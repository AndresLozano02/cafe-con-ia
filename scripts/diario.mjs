// Un video al día, de principio a fin: noticias -> guion -> comprobación contra las fuentes -> voz -> música -> dibujo -> revisión.
//   node scripts/diario.mjs            hace el video de hoy (si ya existe, no lo repite)
//   node scripts/diario.mjs --otra     lo vuelve a hacer desde cero
//   node scripts/diario.mjs --cambio "cambia la segunda noticia"   corrige el guion de hoy y vuelve a hacer el video
//   node scripts/diario.mjs --anterior regresa el video que estaba antes del último cambio
//   node scripts/diario.mjs --guion    usa dia/guion.json tal como está, sin llamar a Claude Code
//   node scripts/diario.mjs --comprobar    usa dia/guion.json, pero antes lo compara con sus fuentes
//   agregar --solo-guion se detiene con el guion aprobado (para probar sin grabar ni dibujar)
// Deja todo en listo/AAAA-MM-DD/ y el avance en dia/estado.json. Si se corta, correrlo sin opciones retoma donde iba.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { enProceso, hoy } from './comun.mjs';
import { VOCES, anota, vozDeHoy } from './voces.mjs';

process.chdir(path.resolve(import.meta.dirname, '..'));
const args = process.argv.slice(2), HOY = hoy();
const DESTINO = `listo/${HOY}`, t0 = Date.now(), min = () => ((Date.now() - t0) / 60000).toFixed(1);
const estado = (fase, extra = {}) => { writeFileSync('dia/estado.tmp', JSON.stringify({ fecha: HOY, fase, pid: process.pid, minutos: +min(), actualizado: new Date().toISOString(), ...extra }, null, 1)); renameSync('dia/estado.tmp', 'dia/estado.json'); console.log(`[${min()} min] ${fase}${extra.detalle ? ': ' + extra.detalle : ''}`); };
const lee = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const termina = (fase, extra) => { estado(fase, extra); process.exit(fase === 'listo' ? 0 : 1); };
const CARPETA = path.resolve(DESTINO), ANTERIOR = 'listo/anterior', PIEZAS = ['video.mp4', 'vista.mp4', 'portada.jpg', 'resumen.jpg', 'texto.txt', 'guion.json', 'voz.json'];
const mueve = (de, a) => { mkdirSync(a, { recursive: true }); for (const f of PIEZAS) if (existsSync(`${de}/${f}`)) renameSync(`${de}/${f}`, `${a}/${f}`); };
const apunta = (g) => { // historial: para no repetir noticias otro día
  const h = lee('historial.json', []).filter((x) => x.fecha !== HOY);
  for (const e of g.escenas) if (e.tipo === 'noticia' && e.id !== 'n1b') h.push({ fecha: HOY, titulo: e.titulo_original ?? e.titulo.replace(/\*/g, ''), en_pantalla: e.titulo.replace(/\*/g, ''), objeto: e.objeto, mundo: e.mundo, link: e.link, ...(e.id === 'n1' ? { formula: g.escenas[0].formula, cierre: g.escenas.at(-1).objeto } : {}) });
  writeFileSync('historial.json', JSON.stringify(h.slice(-90), null, 1));
};

mkdirSync('dia', { recursive: true });
if (enProceso(lee('dia/estado.json'), HOY)) { console.log('Ya hay un video en proceso; no lanzo otro.'); process.exit(0); }
if (lee(`${DESTINO}/publicado.json`)?.hecho) termina('listo', { carpeta: CARPETA, detalle: 'ya se publicó hoy, no lo toco' });
if (args.includes('--anterior')) {
  if (lee(`${ANTERIOR}/fecha.json`) !== HOY || !existsSync(`${ANTERIOR}/video.mp4`)) termina('error', { detalle: 'no hay guardado un video anterior de hoy' });
  mueve(ANTERIOR, DESTINO); copyFileSync(`${DESTINO}/guion.json`, 'dia/guion.json'); writeFileSync('dia/guion.fecha', HOY); rmSync('dia/pedido.json', { force: true });
  apunta(lee('dia/guion.json')); termina('listo', { carpeta: CARPETA, detalle: 'quedó el video de antes del cambio' });
}

// Lo que se pide queda anotado en dia/pedido.json hasta que el guion queda aprobado: si se corta antes, la siguiente vuelta retoma ese mismo pedido
const PEDIDO = 'dia/pedido.json', anotado = lee(PEDIDO), nuevo = args.includes('--cambio') ? { tipo: 'cambio', texto: (args[args.indexOf('--cambio') + 1] ?? '').trim() } : args.includes('--otra') ? { tipo: 'otra' } : args.includes('--guion') || args.includes('--comprobar') ? { tipo: 'guion', comprobar: args.includes('--comprobar') } : undefined;
const pide = nuevo ?? (anotado?.fecha === HOY ? anotado : undefined), CAMBIO = pide?.tipo === 'cambio' ? pide.texto : '';
const guionDeHoy = existsSync('dia/guion.fecha') && readFileSync('dia/guion.fecha', 'utf8').trim() === HOY;
const base = guionDeHoy ? lee('dia/guion.json') : anotado?.fecha === HOY ? anotado.base : undefined; // el último guion aprobado de hoy: sobre ese se hacen los cambios
if (pide?.tipo === 'cambio' && !CAMBIO) termina('error', { detalle: 'falta decir qué cambio se quiere' });
if (CAMBIO && !base) termina('error', { detalle: 'todavía no hay video de hoy para cambiar' });
if (existsSync(`${DESTINO}/video.mp4`)) {
  if (!pide) termina('listo', { carpeta: CARPETA });
  // El que ya estaba se guarda aparte: mientras se hace el nuevo, el viejo no se puede publicar por error
  rmSync(ANTERIOR, { recursive: true, force: true }); mueve(DESTINO, ANTERIOR); writeFileSync(`${ANTERIOR}/fecha.json`, JSON.stringify(HOY));
}
if (nuevo) { writeFileSync(PEDIDO, JSON.stringify({ fecha: HOY, ...nuevo, base })); rmSync('dia/guion.fecha', { force: true }); }
if (CAMBIO) writeFileSync('dia/guion.json', JSON.stringify(base, null, 1));
const EXTRA = 'src/tres/Extra.tsx', EXTRA_BUENA = 'dia/Extra.buena.tsx'; // las piezas 3D como estaban en el último video que salió bien

/** Corre un paso; devuelve su salida. Se corta si pasa de `max` minutos. */
const corre = (cmd, a, { max = 10, entrada, bitacora, env } = {}) => new Promise((si) => {
  let txt = '';
  const p = spawn(cmd, a, { stdio: [entrada === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, ...env } });
  const reloj = setTimeout(() => { txt += `\n(se cortó a los ${max} minutos)`; p.kill('SIGTERM'); setTimeout(() => p.kill('SIGKILL'), 8000).unref(); }, max * 60000);
  const fd = bitacora ? openSync(bitacora, 'a') : 0;
  const junta = (b) => { txt = (txt + b).slice(-60000); if (fd) writeFileSync(fd, b); };
  p.stdout.on('data', junta); p.stderr.on('data', junta);
  p.on('error', (e) => { clearTimeout(reloj); si({ ok: false, txt: String(e) }); });
  p.on('close', (c) => { clearTimeout(reloj); si({ ok: c === 0, txt: txt.trim() }); });
  if (entrada !== undefined) p.stdin.end(entrada);
});
const nodo = (guion, a = [], o) => corre(process.execPath, [`scripts/${guion}.mjs`, ...a], o);
const espera = (s) => new Promise((r) => setTimeout(r, s * 1000));
const falla = (detalle) => { estado('error', { detalle }); process.exit(1); };

// ---------- 1. Claude Code (usa la sesión de Claude de este usuario, no la API) ----------
rmSync('dia/claude.log', { force: true });
const CLAUDE = process.env.CLAUDE_BIN ?? 'claude';
const env = { ...process.env, BASH_DEFAULT_TIMEOUT_MS: '300000', DISABLE_AUTOUPDATER: '1' };
for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT']) delete env[k];
// Leer dentro de esta carpeta ya está permitido; fuera de ella no puede leer ni escribir nada, y menos las credenciales.
const PERMITE = ['WebSearch', 'WebFetch', 'Skill', 'Edit(./dia/**)', 'Edit(./src/tres/Extra.tsx)',
  'Bash(node scripts/validar.mjs)', 'Bash(node scripts/voz.mjs)', 'Bash(node scripts/logos.mjs:*)', 'Bash(node scripts/cuadros.mjs:*)', 'Bash(node scripts/catalogo.mjs:*)', 'Bash(npx tsc -p .)'];
const NIEGA = ['Read(~/.claude/**)', 'Read(**/.credentials.json)', 'Read(//proc/**)', 'Read(//etc/**)', 'Edit(./scripts/**)', 'Edit(./marcas/**)', 'Edit(./numeros/**)', 'Edit(./guia/**)', 'Edit(./.claude/**)', 'Edit(./CLAUDE.md)'];
const claude = (texto, sigue) => corre(CLAUDE, ['-p', ...(sigue ? ['--continue'] : []), '--model', process.env.CLAUDE_MODELO ?? 'opus', '--effort', process.env.CLAUDE_ESFUERZO ?? 'medium', '--permission-mode', 'default', '--allowedTools', ...PERMITE, '--disallowedTools', ...NIEGA, '--output-format', 'text'], { max: 25, entrada: texto, bitacora: 'dia/claude.log', env });
const conSesion = async () => { const s = await corre(CLAUDE, ['auth', 'status'], { max: 1, env }); if (!/"loggedIn":\s*true/.test(s.txt)) falla('Claude Code no tiene sesión iniciada. Hay que iniciar sesión otra vez en la terminal del agente.'); };
/** Pasa el guion por validar.mjs y, si algo falla, se lo regresa a Claude Code en la misma conversación. */
const hastaQuePase = async (vueltas) => {
  for (let i = 0; ; i++) {
    const v = await nodo('validar', [], { max: 3 });
    if (v.ok) return v;
    if (i === vueltas) return nodo('validar', ['--tolera'], { max: 3 }); // si solo quedan detalles de estilo, sale así
    estado('corrigiendo el guion', { detalle: v.txt.split('\n').slice(0, 3).join(' ').slice(0, 240) });
    // Si lo que truena es una pieza 3D nueva, el último intento vuelve a la versión que sí compilaba
    if (i === vueltas - 1 && /no compila/.test(v.txt)) copyFileSync(EXTRA_BUENA, EXTRA);
    await claude(`La revisión encontró esto en dia/guion.json. Corrígelo y vuelve a correr node scripts/validar.mjs hasta que diga PASA:\n${v.txt}`, existsSync('dia/guion.json'));
  }
};
if (!existsSync(EXTRA_BUENA)) copyFileSync(EXTRA, EXTRA_BUENA);
console.log((await nodo('limpia', [], { max: 3 })).txt.slice(-200)); // los restos de dibujos de otros días: si falla, el video se hace igual
{ const n = await nodo('numeros', [], { max: 1 }); console.log(n.ok ? n.txt : `Sin los números de Instagram: ${n.txt.slice(-200)}`); } // si falla, el video se hace igual

// ---------- 2. Noticias y guion ----------
// Si un intento de hoy se quedó a medias con el guion ya aprobado, se retoma desde ahí
const YA = !pide && guionDeHoy && existsSync('dia/guion.json');
if (pide?.tipo !== 'guion' && !YA) {
  if (!CAMBIO) {
    estado('buscando noticias');
    let n; for (let i = 0; i < 3; i++) { n = await nodo('noticias', [], { max: 3 }); if (n.ok) break; await espera(45); }
    if (!n.ok) falla('No pude leer las noticias: ' + n.txt.slice(-300));
    rmSync('dia/guion.json', { force: true });
  }
  await conSesion();
  estado(CAMBIO ? 'cambiando el guion con Claude Code' : 'escribiendo el guion con Claude Code');
  const c = await claude(`Hoy es ${HOY}. ${CAMBIO ? `el dueño vio el video de hoy y pide este cambio en dia/guion.json: "${CAMBIO}". Haz solo eso, siguiendo CLAUDE.md y guia/PREFERENCIAS.md; si pide otra noticia, escógela de dia/noticias.json y compruébala. Luego repite la revisión de "Antes de entregar".` : readFileSync('guia/PEDIDO.md', 'utf8')}`, false);
  const v = await hastaQuePase(2);
  if (!v.ok) falla(/limit|límite/i.test(c.txt) && !existsSync('dia/guion.json') ? `Claude Code no pudo escribir el guion: ${c.txt.slice(-250)}` : `El guion no pasó la revisión: ${v.txt.slice(0, 500)}`);
}
if ((pide?.tipo !== 'guion' || pide.comprobar) && !YA) {
  // Ojos frescos: otra conversación compara cada frase con la nota original, porque después nadie revisa
  if (pide?.comprobar) await conSesion();
  estado('comprobando el guion contra sus fuentes');
  const c = await claude(readFileSync('guia/VERIFICAR.md', 'utf8'), false);
  estado('guion comprobado', { detalle: c.txt.slice(-300).replace(/\s+/g, ' ') });
}
{ const v = await hastaQuePase(pide?.tipo === 'guion' && !pide.comprobar || YA ? 0 : 2); if (!v.ok) falla(`El guion no pasó la revisión: ${v.txt.slice(0, 500)}`); }
writeFileSync('dia/guion.fecha', HOY); rmSync(PEDIDO, { force: true });
if (args.includes('--solo-guion')) termina('error', { detalle: 'prueba: solo el guion, sin voz ni video' });

// ---------- 3. Voz, música y efectos ----------
estado('grabando la voz');
if (!existsSync('public/sfx/whoosh.wav')) await nodo('sfx');
const voz = await nodo('voz', [], { max: 12 });
if (!voz.ok) falla('Falló la voz: ' + voz.txt.slice(-400));
const dura = () => lee('src/dia/voz.json').reduce((a, e) => a + e.cuadros, 0) / 30, cabe = (s) => s >= 28 && s <= 85;
// Prueba de voces: la de siempre ya quedó arriba, de respaldo. Si la nueva no se puede grabar, el video sale con esa y no pierde el día
const TOCA = vozDeHoy(), GUION = createHash('sha1').update(readFileSync('dia/guion.json')).digest('hex').slice(0, 12), ya = lee('dia/voz-hoy.json'); let usada = 'siempre', motivo;
// Si este mismo guion ya se había quedado con la de siempre y se cortó al dibujar, no se cambia de voz a medio video: se perdería lo dibujado
if (ya?.fecha === HOY && ya.guion === GUION && ya.toca === TOCA && ya.usada === 'siempre') motivo = ya.motivo;
else if (TOCA) {
  estado('grabando con la voz nueva', { detalle: `la ${TOCA}, ${VOCES[TOCA]}` });
  const g = await nodo('elevenlabs', [TOCA], { max: 20 }), n = g.ok ? await nodo('voz', [], { max: 5, env: { GRABADA: 'dia/voz-elevenlabs' } }) : g;
  if (n.ok && cabe(dura())) usada = TOCA;
  else { motivo = n.ok ? `quedaría de ${dura().toFixed(0)} segundos` : n.txt.split('\n').at(-1).slice(-200); await nodo('voz', [], { max: 12 }); }
  console.log(g.txt.slice(-300), motivo ? `\nSale con la voz de siempre: ${motivo}` : '');
}
anota(TOCA, usada, motivo, GUION);
const seg = dura();
if (!cabe(seg)) falla(`El video duraría ${seg.toFixed(0)} segundos.`);
const mus = await nodo('musica', [String(seg), HOY]);
if (!mus.ok) falla('Falló la música: ' + mus.txt.slice(-300));

// ---------- 4. Render (con prioridad baja para no estorbar a lo demás del servidor) ----------
mkdirSync('out', { recursive: true });
const render = (escala, procesos, max) => (process.platform === 'linux' ? corre('nice', ['-n', '10', process.execPath, 'scripts/render.mjs', 'out/dia.mp4', escala, procesos], { max, bitacora: 'dia/render.log' }) : nodo('render', ['out/dia.mp4', escala], { max, bitacora: 'dia/render.log' }));
rmSync('dia/render.log', { force: true });
estado('dibujando el video', { detalle: `${seg.toFixed(0)} segundos` });
let r = await render('1', '2', 75), rev = r.ok ? await nodo('revisar', ['out/dia.mp4'], { max: 5 }) : r;
// Si se cortó a medias se aprovechan los tramos ya dibujados; si el video completo salió mal, se empieza de cero
if (!rev.ok) { if (r.ok) rmSync('out/tramos', { recursive: true, force: true }); estado('segundo intento de dibujo', { detalle: rev.txt.slice(-200) }); r = await render('0.7', '1', 60); rev = r.ok ? await nodo('revisar', ['out/dia.mp4'], { max: 5 }) : r; }
// Si truena por una pieza 3D nueva, se dibuja sin ella: mejor un video sin ese objeto que ninguno
if (!rev.ok && existsSync(EXTRA_BUENA) && readFileSync(EXTRA_BUENA, 'utf8') !== readFileSync(EXTRA, 'utf8')) {
  estado('tercer intento, sin la pieza nueva', { detalle: rev.txt.slice(-200) }); copyFileSync(EXTRA_BUENA, EXTRA);
  r = await render('0.7', '1', 50); rev = r.ok ? await nodo('revisar', ['out/dia.mp4'], { max: 5 }) : r;
}
if (!rev.ok) falla('El video no pasó la revisión: ' + rev.txt.slice(-400));

// ---------- 5. Entrega ----------
const g = lee('dia/guion.json');
mkdirSync(DESTINO, { recursive: true });
await nodo('cuadros', [`${DESTINO}/portada.jpg`, '1', '0'], { max: 4 }); // el primer cuadro: Instagram lo usa de portada
await nodo('tira', ['out/dia.mp4', `${DESTINO}/resumen.jpg`, '45', '0', '99999', '216'], { max: 3 });
await nodo('ligero', ['out/dia.mp4', `${DESTINO}/vista.mp4`], { max: 5 });
writeFileSync(`${DESTINO}/texto.txt`, g.descripcion.trim() + '\n');
copyFileSync('dia/guion.json', `${DESTINO}/guion.json`); copyFileSync('dia/voz-hoy.json', `${DESTINO}/voz.json`);
renameSync('out/dia.mp4', `${DESTINO}/video.mp4`);
apunta(g); copyFileSync(EXTRA, EXTRA_BUENA); rmSync('out/tramos', { recursive: true, force: true });
// Solo se guardan las carpetas de los últimos 14 días que hizo este programa
for (const d of readdirSync('listo')) if (/^\d{4}-\d\d-\d\d$/.test(d) && Date.now() - statSync(`listo/${d}`).mtimeMs > 14 * 864e5) rmSync(`listo/${d}`, { recursive: true, force: true });
estado('listo', { carpeta: CARPETA, detalle: rev.txt.split('\n')[0] });
