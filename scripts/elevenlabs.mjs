// Graba el guion con una voz de ElevenLabs. La API regresa en qué segundo suena cada letra: de ahí salen los subtítulos, los gestos y la boca del robot.
// Uso: ELEVENLABS_API_KEY=... node scripts/elevenlabs.mjs <A|B|C|id de la voz> [guion=dia/guion.json]
// Deja dia/voz-elevenlabs/, que voz.mjs convierte en video con GRABADA=dia/voz-elevenlabs. Sale con error si no se pudo; entonces se usa la voz local.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { analizar } from './texto.mjs';

const SR = 24000, DE = 'dia/voz-elevenlabs';
const { ELEVENLABS_API_KEY: CLAVE, ELEVENLABS_URL: URL_ = 'https://api.elevenlabs.io', ELEVENLABS_MODEL: MODELO = 'eleven_multilingual_v2' } = process.env;
const lee = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return undefined; } };
const letra = (c) => c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** El texto que se manda y qué letras ocupa cada palabra. Lo marcado como [lo que se ve|como se dice] va como se dice. */
export function textoDe(voz) {
  let texto = ''; const rangos = [];
  for (const p of analizar(voz).palabras) {
    const abre = p.clave ? '' : (p.ver.match(/^[¡¿(«]+/)?.[0] ?? ''), dice = p.clave ? p.ver : p.decir, cierra = p.signoVer || p.signo || '';
    if (texto) texto += ' ';
    texto += abre; const ini = [...texto].length; texto += dice; rangos.push([ini, [...texto].length]); texto += cierra;
  }
  if (!/[.!?…]$/.test(texto)) texto += '.';
  return { texto, rangos };
}

/** De los tiempos por letra a los tiempos por palabra y la forma de la boca. */
export function tiemposDe({ texto, rangos }, a) {
  if (!a || a.characters.join('') !== texto) throw new Error('los tiempos que regresó ElevenLabs no son de este texto');
  const ini = a.character_start_times_seconds, fin = a.character_end_times_seconds;
  return { palabras: rangos.map(([x, y]) => [ini[x], fin[y - 1]]), boca: a.characters.map((c, i) => [letra(c), ini[i], fin[i]]) };
}

/** Reintenta solo lo que puede salir bien después: saturación, fallas del servidor o de la red. */
async function pide(voz, texto, intentos = 4) {
  let motivo;
  for (let n = 0; n < intentos; n++) {
    if (n) await new Promise((r) => setTimeout(r, Number(process.env.PAUSA_MS ?? 1000) * 2 ** (n - 1)));
    let r;
    try {
      r = await fetch(`${URL_}/v1/text-to-speech/${encodeURIComponent(voz)}/with-timestamps?output_format=pcm_${SR}`, {
        method: 'POST', headers: { 'xi-api-key': CLAVE, 'content-type': 'application/json' }, body: JSON.stringify({ text: texto, model_id: MODELO }), signal: AbortSignal.timeout(120000) });
      if (r.ok) return await r.json();
      motivo = `HTTP ${r.status} ${(await r.text()).slice(0, 200)}`;
    } catch (e) { motivo = e.name; }
    if (r && !r.ok && r.status !== 429 && r.status < 500) break;
  }
  throw new Error(`ElevenLabs no pudo: ${motivo}`);
}

function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export async function graba(cual, ruta = 'dia/guion.json') {
  if (!CLAVE) throw new Error('falta ELEVENLABS_API_KEY');
  const voz = lee('guia/VOCES.json')?.ids?.[cual] ?? cual, escenas = JSON.parse(readFileSync(ruta, 'utf8')).escenas.map((e) => ({ id: e.id, ...textoDe(e.voz) }));
  const id = createHash('sha1').update(JSON.stringify([MODELO, voz, escenas])).digest('hex').slice(0, 24);
  if (lee(`${DE}/voz.json`)?.id === id && escenas.every((e) => existsSync(`${DE}/${e.id}.wav`))) return 'ya estaba grabada'; // no se paga dos veces
  const NUEVO = `${DE}.tmp`; rmSync(NUEVO, { recursive: true, force: true }); mkdirSync(NUEVO, { recursive: true });
  const salida = [];
  for (const e of escenas) {
    const r = await pide(voz, e.texto);
    salida.push({ id: e.id, ...tiemposDe(e, r.alignment) });
    writeFileSync(`${NUEVO}/${e.id}.wav`, wav(Buffer.from(r.audio_base64, 'base64')));
  }
  writeFileSync(`${NUEVO}/voz.json`, JSON.stringify({ id, voz: cual, escenas: salida }));
  rmSync(DE, { recursive: true, force: true }); renameSync(NUEVO, DE); // nunca queda a medias
  return `grabada, ${escenas.reduce((a, e) => a + e.texto.length, 0)} letras`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [cual, ruta] = process.argv.slice(2);
  try { if (!cual) throw new Error('falta decir la voz'); console.log(`Voz ${cual}: ${await graba(cual, ruta)}`); } catch (e) { console.log(`Voz ${cual}: ${e.message}`); process.exitCode = 1; }
}
