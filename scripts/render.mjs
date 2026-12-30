// Dibuja el video en tramos de 5 segundos y al final los une con el sonido.
// Si el proceso se corta, al correrlo otra vez sigue desde el último tramo terminado.
// Uso: node scripts/render.mjs [salida=out/video.mp4] [escala3d=1] [procesos]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { RenderInternals, getVideoMetadata, renderMedia, selectComposition } from '@remotion/renderer';

const [salida = 'out/video.mp4', escala3d = '1', procesos = String(Math.max(1, Math.min(4, cpus().length >> 1)))] = process.argv.slice(2);
const TRAMO = 150, TRAMOS = 'out/tramos';
const chromiumOptions = { gl: process.platform === 'linux' ? 'swangle' : 'angle' }, inputProps = { escala3d: Number(escala3d) };
const NITIDEZ = { colorSpace: 'bt709', crf: 14, jpegQuality: 100 }; // colores exactos en cualquier pantalla y casi sin comprimir: Instagram comprime otra vez, y entre mejor le llegue, mejor queda
const comun = { inputProps, chromiumOptions, timeoutInMilliseconds: 120000, concurrency: Number(procesos), overwrite: true, onBrowserLog: (l) => { if (l.type === 'error') console.log('navegador:', l.text.slice(0, 200)); } };
const t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(0);

// La huella cambia si cambia cualquier cosa que se dibuja o suena: así nunca se mezclan tramos de dos videos distintos
const huella = createHash('sha1').update(`tramos de ${TRAMO} ${JSON.stringify(NITIDEZ)}`);
for (const d of ['src', 'public']) for (const f of readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.join(x.parentPath, x.name)).sort()) huella.update(f.replaceAll('\\', '/')).update(readFileSync(f));
const DIR = `${TRAMOS}/${huella.digest('hex').slice(0, 16)}`;
if (existsSync(TRAMOS)) for (const d of readdirSync(TRAMOS)) if (path.basename(DIR) !== d) rmSync(`${TRAMOS}/${d}`, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true }); mkdirSync(path.dirname(salida), { recursive: true });

const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Noticias', inputProps, chromiumOptions }), N = composition.durationInFrames;
const tramos = Array.from({ length: Math.ceil(N / TRAMO) }, (_, i) => ({ archivo: `${DIR}/${String(i).padStart(2, '0')}.mp4`, ini: i * TRAMO, fin: Math.min(N, (i + 1) * TRAMO) - 1 }));
const listos = tramos.filter((t) => existsSync(t.archivo)).length;
console.log(`Empaquetado en ${seg()}s; ${N} cuadros con ${procesos} procesos${listos ? `; retomo: ${listos} de ${tramos.length} tramos ya estaban` : ''}`);

/** Se dibuja con otro nombre y se renombra al terminar: un archivo a medias nunca cuenta como listo. */
const hacer = async (archivo, opciones) => {
  if (existsSync(archivo)) return;
  const parcial = archivo.replace(/(\.\w+)$/, '.parcial$1');
  await renderMedia({ serveUrl, ...comun, ...opciones, outputLocation: parcial });
  renameSync(parcial, archivo);
};
for (const t of tramos) {
  let ultimo = 0;
  await hacer(t.archivo, { composition, codec: 'h264', ...NITIDEZ, pixelFormat: 'yuv420p', muted: true, frameRange: [t.ini, t.fin], onProgress: ({ renderedFrames }) => { if (renderedFrames - ultimo >= 100) { ultimo = renderedFrames; console.log(`${t.ini + renderedFrames}/${N} cuadros, ${seg()}s`); } } });
}
await hacer(`${DIR}/sonido.wav`, { composition: await selectComposition({ serveUrl, id: 'Sonido', chromiumOptions }), codec: 'wav' });

// Unir sin volver a comprimir la imagen
const bin = RenderInternals.getExecutablePath({ type: 'ffmpeg', indent: false, logLevel: 'error', binariesDirectory: null });
writeFileSync(`${DIR}/lista.txt`, tramos.map((t) => `file '${path.basename(t.archivo)}'`).join('\n'));
execFileSync(bin, ['-y', '-v', 'error', '-r', String(composition.fps), '-f', 'concat', '-safe', '0', '-i', `${DIR}/lista.txt`, '-i', `${DIR}/sonido.wav`, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', salida], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, LD_LIBRARY_PATH: path.dirname(bin) } });
const { durationInSeconds } = await getVideoMetadata(salida);
if (Math.abs(durationInSeconds - N / composition.fps) > 0.15) { rmSync(DIR, { recursive: true, force: true }); throw new Error(`El video unido dura ${durationInSeconds} s y debía durar ${N / composition.fps} s`); }
console.log(`LISTO ${salida} ${(statSync(salida).size / 1048576).toFixed(1)} MB en ${seg()}s`);
process.exit(0);
