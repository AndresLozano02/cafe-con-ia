// Voz local (Kokoro) con tiempos por palabra y forma de la boca.
// Uso: node scripts/voz.mjs [guion=dia/guion.json]
// Con GRABADA=dia/voz-elevenlabs usa el audio que ya grabó ElevenLabs (scripts/elevenlabs.mjs); lo demás es igual.
// Escribe public/dia/<id>.wav y src/dia/voz.json (tiempos, boca y señales de cada escena).
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import ort from 'onnxruntime-node';
import { createEspeak } from '@spelling-creator/spellophone';
import { analizar, frasesDe } from './texto.mjs';
import { entradaDe } from './comun.mjs';
import { preparar } from './logos.mjs';

const RUTA = process.argv[2] ?? 'dia/guion.json';
const MODELO = process.env.MODELO_VOZ ?? 'modelo';
const FPS = 30, SR = 24000, UNIDAD = 600 / SR; // cada unidad de duración del modelo = 25 ms
const guion = JSON.parse(readFileSync(RUTA, 'utf8'));
const GRABADA = process.env.GRABADA ? JSON.parse(readFileSync(`${process.env.GRABADA}/voz.json`, 'utf8')) : undefined;
const VOZ = GRABADA ? `nueva ${GRABADA.voz}` : guion.voz ?? 'em_alex';
const RITMO = JSON.parse(readFileSync('src/ritmo.json', 'utf8')); // velocidad, silencios y pulso: se cambian ahí
const VELOCIDAD = guion.velocidad ?? RITMO.voz;
const CUADROS_POR_PULSO = RITMO.pulso / 2; // medio pulso: los cortes caen en el ritmo de la música sin dejar silencio de más

const vocab = JSON.parse(readFileSync(`${MODELO}/tokenizer.json`, 'utf8')).model.vocab;
let sesion, espeak, estilos; // se cargan solo si alguna escena cambió
const cargar = async () => {
  if (sesion) return;
  const buf = readFileSync(`${MODELO}/voices/${VOZ}.bin`); estilos = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  sesion = await ort.InferenceSession.create(`${MODELO}/model.onnx`, { intraOpNumThreads: 2 });
  espeak = await createEspeak();
  espeak.setVoice('es-419'); // español latino
};

const TIES = { 'a^ɪ': 'I', 'a^ʊ': 'W', 'd^z': 'ʣ', 'd^ʒ': 'ʤ', 'e^ɪ': 'A', 'o^ʊ': 'O', 'ə^ʊ': 'Q', 's^s': 'S', 't^s': 'ʦ', 't^ʃ': 'ʧ', 'ɔ^ɪ': 'Y' };
const aFonemas = (t) => {
  let p = espeak.phonemes(t, { separator: '^', tie: true }).replace(/\([a-z]+(?:-[a-z]+)*\)/g, '');
  for (const [k, v] of Object.entries(TIES)) p = p.replaceAll(k, v);
  return [...p.replace(/[\^-]/g, '').replace(/\s+/g, ' ').trim()].filter((c) => c in vocab).join('');
};

// Palabras de una frase -> cadena de fonemas y rango de caracteres de cada palabra.
function fonemasDe(palabras) {
  let cadena = '';
  const rangos = [];
  for (let i = 0; i < palabras.length; ) {
    let j = i;
    while (j < palabras.length - 1 && !palabras[j].signo) j++;
    const clausula = palabras.slice(i, j + 1);
    const juntas = aFonemas(clausula.map((p) => p.decir).join(' ')).split(' ');
    const cuenta = clausula.map((p) => p.decir.split(/\s+/).length);
    // Si espeak unió o partió palabras, se pide cada una por separado para no perder la sincronía.
    const partes = juntas.length === cuenta.reduce((a, b) => a + b, 0)
      ? cuenta.map((n) => juntas.splice(0, n).join(' '))
      : clausula.map((p) => aFonemas(p.decir));
    partes.forEach((f, k) => {
      if (cadena && !cadena.endsWith(' ')) cadena += ' ';
      const ini = [...cadena].length;
      cadena += f;
      rangos.push([ini, [...cadena].length]);
      if (clausula[k].signo) cadena += clausula[k].signo;
    });
    i = j + 1;
  }
  return { cadena, rangos };
}

const ABIERTAS = { a: 1, ɑ: 1, ɐ: 0.95, I: 0.9, W: 0.9, e: 0.6, ɛ: 0.65, A: 0.6, o: 0.75, ɔ: 0.8, O: 0.75, Y: 0.75, i: 0.32, ɪ: 0.32, u: 0.42, ʊ: 0.42, ə: 0.5, ʌ: 0.7 };
const REDONDAS = new Set(['o', 'ɔ', 'O', 'u', 'ʊ', 'w', 'W', 'Y']);
const CERRADAS = new Set(['m', 'b', 'p', 'β']);

// Sin algo antes, el modelo se come la primera consonante de cada frase; estos puntos le dan aire y no suenan.
const AIRE = ['…', ' '];
// El modelo estira cada sonido un número entero de unidades y lo dice 3 unidades antes de lo que marca (Kokoro hace la misma corrección).
// Con decimales las palabras se iban atrasando hasta medio segundo, y los silencios caían a media palabra (25-dic-2026).
const ADELANTO = 3;
async function decir(palabras) {
  const { cadena, rangos } = fonemasDe(palabras);
  const simbolos = [...cadena];
  if (simbolos.length > 505) throw new Error('Frase demasiado larga para la voz: ' + palabras.map((p) => p.ver).join(' '));
  const n = AIRE.length, ids = [0, ...[...AIRE, ...simbolos].map((c) => vocab[c]), 0];
  const off = Math.min(simbolos.length, 509) * 256;
  const { waveform, durations } = await sesion.run({
    input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    style: new ort.Tensor('float32', estilos.slice(off, off + 256), [1, 256]),
    speed: new ort.Tensor('float32', [VELOCIDAD], [1]),
  });
  const dur = Array.from(durations.data, (d) => Math.max(1, Math.round(Number(d))));
  const largo = waveform.data.length / SR, suma = dur.reduce((a, b) => a + b, 0) * UNIDAD, exacto = Math.abs(largo - suma) < 0.03;
  const t = [-ADELANTO * UNIDAD];
  for (const d of dur) t.push(t.at(-1) + d * UNIDAD * (exacto ? 1 : largo / suma));
  const tiempos = rangos.map(([a, b]) => [Math.max(0, t[n + a + 1]), t[n + b + 1]]);
  const boca = simbolos.map((c, i) => ({ c, ini: t[n + i + 1], fin: t[n + i + 2] }));
  return { audio: Float32Array.from(waveform.data), tiempos, boca, exacto };
}

// ---------- Acabado del audio: limpia graves, da presencia, comprime y normaliza ----------
function biquad(x, tipo, f, q, db = 0) {
  const A = 10 ** (db / 40), w = (2 * Math.PI * f) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (tipo === 'hp') [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
  else [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
function comprimir(x, umbral = -22, razon = 3) {
  let env = 0;
  const y = new Float32Array(x.length), at = Math.exp(-1 / (0.004 * SR)), re = Math.exp(-1 / (0.12 * SR));
  const mira = Math.round(0.004 * SR); // se adelanta 4 ms para no saturar el arranque
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[Math.min(x.length - 1, i + mira)]);
    env = a > env ? at * env + (1 - at) * a : re * env + (1 - re) * a;
    const db = 20 * Math.log10(env + 1e-9);
    y[i] = x[i] * 10 ** ((db > umbral ? (umbral - db) * (1 - 1 / razon) : 0) / 20);
  }
  return y;
}
const rms = (x) => { let s = 0, n = 0; for (const v of x) if (Math.abs(v) > 0.004) { s += v * v; n++; } return Math.sqrt(s / Math.max(1, n)); };
function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  return b;
}

/** Acomoda los silencios sin tocar ninguna palabra: solo trabaja donde de verdad no suena nada.
 *  Después de un punto completa un respiro corto; lo demás solo se recorta si sale largo. Si la voz dice algo de corrido, así se queda. */
function acomoda(x, tiempos, signos, arranque, exacto) {
  const pico = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0.001), paso = Math.round(0.005 * SR), S = RITMO.silencio, cortes = [];
  const suena = (i) => { let s = 0; for (let j = i; j < i + paso; j++) s += (x[j] ?? 0) ** 2; return Math.sqrt(s / paso) >= 0.016 * pico; };
  const callado = (a, b) => { // tramo más largo sin sonido entre a y b (segundos)
    let mejor = [a, a], ini = null;
    for (let i = Math.max(0, Math.round(a * SR)); i + paso <= b * SR; i += paso) if (!suena(i)) { ini ??= i; if ((i + paso - ini) / SR > mejor[1] - mejor[0]) mejor = [ini / SR, (i + paso) / SR]; } else ini = null;
    return mejor;
  };
  let uno = 0, ultimo = x.length - paso;
  while (uno < ultimo && !suena(uno)) uno += paso;
  while (ultimo > uno && !suena(ultimo)) ultimo -= paso;
  if (uno / SR - arranque > 0.02) cortes.push([0, uno / SR - arranque]);
  if (exacto) for (let i = 0; i + 1 < tiempos.length; i++) {
    const finFrase = /[.!?…]/.test(signos[i] ?? ''), deja = finFrase ? S.frase : S.coma, [p, q] = callado(tiempos[i][1] - 0.05, tiempos[i + 1][0] + 0.05), hay = q - p;
    if (hay > deja + 0.03) cortes.push([p + deja / 2, hay - deja]);
    else if (finFrase && hay >= 0.04 && hay < deja - 0.02) cortes.push([(p + q) / 2, hay - deja]); // le falta: se completa a la mitad del hueco
  }
  const y = [], orilla = Math.round(0.004 * SR); let desde = 0;
  const copia = (a, b) => { const n = b - a; for (let i = 0; i < n; i++) y.push((x[a + i] ?? 0) * Math.min(1, (desde ? i : orilla) / orilla, (n - i) / orilla)); };
  for (const [en, quita] of cortes) { const i = Math.round(en * SR); copia(desde, i); if (quita < 0) for (let k = 0; k < -quita * SR; k++) y.push(0); desde = quita > 0 ? i + Math.round(quita * SR) : i; }
  copia(desde, x.length);
  const f = (t) => cortes.reduce((r, [en, quita]) => (t <= en ? r : r - (quita > 0 ? Math.min(quita, t - en) : quita)), t);
  return { x: Float32Array.from(y), f, fin: f((ultimo + paso) / SR) };
}
/** Lee un wav de 16 bits y un canal. */
function leeWav(f) {
  const b = readFileSync(f), d = b.indexOf('data', 12); if (b.readUInt32LE(24) !== SR || b.readUInt16LE(22) !== 1 || b.readUInt16LE(34) !== 16 || d < 0) throw new Error(`${f}: no es el formato que espero`);
  return Float32Array.from({ length: Math.min(b.readUInt32LE(d + 4), b.length - d - 8) >> 1 }, (_, i) => b.readInt16LE(d + 8 + i * 2) / 32768);
}
/** Silencio más largo mientras habla, y lo que se calla al final de la escena (segundos). */
function silencios(x) {
  const paso = Math.round(0.01 * SR), r = Array.from({ length: Math.floor(x.length / paso) }, (_, i) => { let s = 0; for (let j = i * paso; j < (i + 1) * paso; j++) s += x[j] ** 2; return Math.sqrt(s / paso); });
  const tope = 0.012 * Math.max(...r), a = r.findIndex((v) => v >= tope), b = r.findLastIndex((v) => v >= tope);
  let mejor = 0, va = 0; for (let i = a; i <= b; i++) { va = r[i] < tope ? va + 1 : 0; mejor = Math.max(mejor, va); }
  return [mejor / 100, (r.length - 1 - b) / 100];
}

// Escenas ya grabadas: si el texto no cambió, se reusa el audio.
const CACHE = 'dia/cache', RECETA = readFileSync(new URL('./texto.mjs', import.meta.url), 'utf8') + readFileSync(new URL(import.meta.url), 'utf8') + JSON.stringify(RITMO);
for (const d of ['public/dia', 'src/dia', CACHE]) mkdirSync(d, { recursive: true });
for (const f of readdirSync(CACHE)) if (Date.now() - statSync(`${CACHE}/${f}`).mtimeMs > 3 * 864e5) rmSync(`${CACHE}/${f}`);
const salida = [];
const inicio = Date.now();
for (const [n, esc] of guion.escenas.entries()) {
  // Al final de cada escena hay un respiro antes de pasar a otra cosa: más largo si viene la ola de café (cambia de noticia)
  const cola = esc.cola ?? (n === guion.escenas.length - 1 ? RITMO.final.ultimo : entradaDe(guion.escenas, n + 1) === 'ola' ? RITMO.final.ola : RITMO.final.corte);
  const llave = `${CACHE}/${createHash('sha1').update([RECETA, VOZ, GRABADA?.id, VELOCIDAD, esc.tipo, cola, n === 0, esc.voz].join('|')).digest('hex').slice(0, 16)}`;
  if (existsSync(`${llave}.json`)) {
    const d = JSON.parse(readFileSync(`${llave}.json`, 'utf8'));
    copyFileSync(`${llave}.wav`, `public/dia/${esc.id}.wav`);
    salida.push({ ...d, id: esc.id });
    console.log(`${esc.id.padEnd(8)} ${(d.cuadros / FPS).toFixed(1)}s  ${d.palabras.length} palabras (sin cambios)`);
    continue;
  }
  const { palabras, senales } = analizar(esc.voz);
  const PRE = 0.05; // un respiro antes de hablar
  const trozos = [];
  const tiempos = [], boca = [];
  let exacto = true;
  let cursor = PRE;
  if (GRABADA) { // ya trae sus pausas y en qué segundo va cada palabra
    const g = GRABADA.escenas.find((x) => x.id === esc.id); if (g?.palabras.length !== palabras.length) throw new Error(`${esc.id}: la grabación no es de este guion`);
    const audio = leeWav(`${process.env.GRABADA}/${esc.id}.wav`); trozos.push({ en: PRE, audio }); cursor += audio.length / SR;
    for (const [a, b] of g.palabras) tiempos.push([a + PRE, b + PRE]);
    for (const [c, a, b] of g.boca) boca.push({ c, ini: a + PRE, fin: b + PRE });
  } else await cargar();
  for (const frase of GRABADA ? [] : frasesDe(palabras)) {
    const r = await decir(frase);
    trozos.push({ en: cursor, audio: r.audio }); exacto &&= r.exacto;
    r.tiempos.forEach(([a, b]) => tiempos.push([a + cursor, b + cursor]));
    r.boca.forEach((m) => boca.push({ ...m, ini: m.ini + cursor, fin: m.fin + cursor }));
    cursor += r.audio.length / SR + 0.04;
  }
  const crudo = new Float32Array(Math.ceil((cursor + 0.3) * SR));
  for (const { en, audio } of trozos) for (let i = 0, o = Math.round(en * SR); i < audio.length && o + i < crudo.length; i++) crudo[o + i] += audio[i];
  const ap = acomoda(crudo, tiempos, palabras.map((p) => p.signo), n === 0 ? 0.04 : 0.07, exacto && !GRABADA);
  if (!exacto) console.log(`  ${esc.id}: los tiempos de la voz no cuadran con el audio; se queda como salió, sin acomodar silencios`);
  for (const t of tiempos) { t[0] = ap.f(t[0]); t[1] = ap.f(t[1]); }
  for (const b of boca) { b.ini = ap.f(b.ini); b.fin = ap.f(b.fin); }
  const finVoz = ap.fin; // donde se deja de oír
  const cuadros = Math.ceil(((finVoz + cola) * FPS) / CUADROS_POR_PULSO) * CUADROS_POR_PULSO;
  let x = new Float32Array(Math.ceil((cuadros / FPS) * SR));
  x.set(ap.x.subarray(0, x.length));
  x = biquad(x, 'hp', 85, 0.7);
  x = biquad(x, 'pico', 240, 1, -2);
  x = biquad(x, 'pico', 3400, 0.9, 3);
  x = comprimir(x);
  const g = 0.215 / rms(x);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g * 1.1) / 1.1;
  writeFileSync(`public/dia/${esc.id}.wav`, wav(x));

  // Boca por cuadro: [apertura, redondez]
  const labios = [];
  for (let f = 0; f < cuadros; f++) {
    const t = f / FPS + 0.03;
    const m = boca.find((b) => t >= b.ini && t < b.fin);
    const a = !m ? 0 : m.c in ABIERTAS ? ABIERTAS[m.c] : CERRADAS.has(m.c) ? 0 : /[\s.,;:!?…—]/.test(m.c) ? 0 : 0.22;
    labios.push([a, m && REDONDAS.has(m.c) ? 1 : 0]);
  }
  const suave = labios.map((_, i) => [0, 1].map((k) => +(((labios[i - 1] ?? labios[i])[k] + 2 * labios[i][k] + (labios[i + 1] ?? labios[i])[k]) / 4).toFixed(2)));
  salida.push({
    id: esc.id, cuadros, silencios: silencios(x),
    palabras: palabras.map((p, i) => ({ t: p.ver + (p.signoVer ?? ''), ini: +tiempos[i][0].toFixed(3), fin: +tiempos[i][1].toFixed(3) })),
    senales: senales.filter((s) => s.que !== 'pausa').map((s) => ({ que: s.que, en: +(s.antes < tiempos.length ? tiempos[s.antes][0] : finVoz).toFixed(3) })),
    boca: suave,
  });
  writeFileSync(`${llave}.json`, JSON.stringify(salida.at(-1)));
  copyFileSync(`public/dia/${esc.id}.wav`, `${llave}.wav`);
  console.log(`${esc.id.padEnd(8)} ${(cuadros / FPS).toFixed(1)}s  ${palabras.length} palabras`);
}
writeFileSync('src/dia/voz.json', JSON.stringify(salida));
writeFileSync('src/dia/guion.json', JSON.stringify(guion, null, 1));
const sinLogo = await preparar(guion); if (sinLogo.length) console.log(`Sin logo en la colección (sale su nombre): ${sinLogo.join(', ')}`);
const total = salida.reduce((a, e) => a + e.cuadros, 0) / FPS;
console.log(`Voz ${VOZ}: ${total.toFixed(1)}s de video, generada en ${((Date.now() - inicio) / 1000).toFixed(1)}s`);
// Ritmo: a cuántas palabras por minuto va y cuánto dura cada tarjeta en pantalla. El dueño pidió que se pueda seguir sin prisa: lo ideal es de 2.5 a 4.5 segundos por tarjeta.
const dichas = salida.reduce((a, e) => a + e.palabras.length, 0); console.log(`  ${dichas} palabras: ${Math.round((dichas / total) * 60)} por minuto`);
const callados = salida.map((e) => e.silencios), dentro = Math.max(...callados.map((c) => c[0])), entre = Math.max(0, ...callados.slice(0, -1).map((c) => c[1]));
console.log(`  silencios: al hablar, el más largo es de ${dentro.toFixed(2)} s; entre escenas, de ${entre.toFixed(2)} s${dentro > 0.4 || entre > 0.8 ? '  OJO: SE VA A OÍR CON PAUSAS' : ''}`);
const lento = [];
guion.escenas.forEach((e, i) => {
  const s = salida[i], c = [0, ...s.senales.filter((q) => q.que === 'sigue').map((q) => q.en), s.cuadros / FPS], d = c.slice(1).map((x, k) => x - c[k]);
  console.log(`  ritmo ${e.id.padEnd(7)} ${d.map((x) => x.toFixed(1)).join(' · ')}`);
  d.forEach((x, k) => { const que = k ? `la tarjeta ${k} (${e.tarjetas?.[k - 1]?.tipo})` : 'el título'; if (x > RITMO.tarjeta.maximo) lento.push(`${e.id}: ${que} dura ${x.toFixed(1)} s sin cambiar; mueve un {sigue} o acorta esa parte de la voz.`); if (x < (e.id === 'gancho' ? 1.4 : RITMO.tarjeta.minimo)) lento.push(`${e.id}: ${que} dura solo ${x.toFixed(1)} s y no da tiempo de leerla; mueve el {sigue} que sigue o quita esa tarjeta.`); });
});
if (total > 60) lento.push(`El video dura ${total.toFixed(0)} s y lo ideal es de 45 a 55: quita unas ${Math.ceil((total - 55) * dichas / total)} palabras. Cuenta menos cosas; no lo digas más rápido.`);
console.log(lento.length ? 'RITMO POR ARREGLAR\n- ' + lento.join('\n- ') : 'RITMO BIEN: da tiempo de leer cada tarjeta');
if (!existsSync('public/sfx/whoosh.wav')) console.log('Faltan los efectos: corre node scripts/sfx.mjs');
