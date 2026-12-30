// Revisión final del mp4: duración, tamaño, volumen (LUFS), recortes de audio y cuadros vacíos. Sale con error si algo no pasa.
// Uso: node scripts/revisar.mjs <video.mp4>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { RenderInternals, getVideoMetadata } from '@remotion/renderer';

const video = process.argv[2], bin = RenderInternals.getExecutablePath({ type: 'ffmpeg', indent: false, logLevel: 'error', binariesDirectory: null });
const ff = (a) => execFileSync(bin, ['-v', 'error', ...a], { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28, env: { ...process.env, LD_LIBRARY_PATH: path.dirname(bin) } });
const dir = mkdtempSync(path.join(tmpdir(), 'revisar-')), fallas = [];
const m = await getVideoMetadata(video), mb = statSync(video).size / 1048576;
if (m.width !== 1080 || m.height !== 1920) fallas.push(`tamaño ${m.width}x${m.height}`);
if (m.durationInSeconds < 25 || m.durationInSeconds > 88) fallas.push(`dura ${m.durationInSeconds.toFixed(1)} s (debe ser de 25 a 88)`);

// ---------- Audio: sonoridad con el filtro K de la norma BS.1770 ----------
ff(['-i', video, '-vn', '-ac', '2', '-ar', '48000', '-f', 'wav', path.join(dir, 'a.wav')]);
const w = readFileSync(path.join(dir, 'a.wav')), ini = w.indexOf('data') + 8, n = (w.length - ini) >> 2;
const canal = (c) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = w.readInt16LE(ini + i * 4 + c * 2) / 32768; return x; };
const biq = (x, b0, b1, b2, a1, a2) => { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
const can = [canal(0), canal(1)];
const k = can.map((x) => biq(biq(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585), 1, -2, 1, -1.99004745483398, 0.99007225036621));
const bl = [], paso = 4800 * 1; for (let i = 0; i + 19200 <= n; i += paso) { let s = 0; for (const c of k) for (let j = i; j < i + 19200; j++) s += c[j] * c[j]; bl.push(s / 19200); }
const lufs = (p) => -0.691 + 10 * Math.log10(p), media = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const g1 = bl.filter((p) => lufs(p) > -70), rel = lufs(media(g1)) - 10, volumen = lufs(media(g1.filter((p) => lufs(p) > rel)));
const pico = can.reduce((q, x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), q), 0), topes = can.reduce((q, x) => q + x.reduce((a, v) => a + (Math.abs(v) > 0.999 ? 1 : 0), 0), 0);
if (volumen < -20 || volumen > -9) fallas.push(`volumen ${volumen.toFixed(1)} LUFS`);
if (topes > 400) fallas.push(`audio saturado (${topes} muestras al tope)`);

// ---------- Imagen: un cuadro por segundo; ninguno debe estar vacío ni quedarse congelado ----------
ff(['-i', video, '-r', '1', '-s', '108x192', '-q:v', '4', path.join(dir, 'c%04d.jpg')]);
let antes, iguales = 0, vacios = 0;
for (const c of readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort()) {
  const px = await sharp(path.join(dir, c)).greyscale().raw().toBuffer(), med = media([...px]), de = Math.sqrt(media([...px].map((v) => (v - med) ** 2)));
  if (de < 9) vacios++;
  if (antes && media([...px].map((v, i) => Math.abs(v - antes[i]))) < 0.35) iguales++;
  antes = px;
}
if (vacios > 6) fallas.push(`${vacios} segundos con pantalla vacía`);
if (iguales > 2) fallas.push(`${iguales} segundos congelados`);
rmSync(dir, { recursive: true, force: true });
console.log(`${m.durationInSeconds.toFixed(1)} s, ${m.width}x${m.height}, ${mb.toFixed(1)} MB, ${volumen.toFixed(1)} LUFS, pico ${pico.toFixed(2)}, topes ${topes}, vacíos ${vacios}, congelados ${iguales}`);
if (fallas.length) { console.log('NO PASA: ' + fallas.join('; ')); process.exit(1); }
console.log('PASA');
