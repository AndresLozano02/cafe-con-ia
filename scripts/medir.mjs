// Mide cuántos segundos tarda cada cuadro. Uso: node scripts/medir.mjs <escala3d> <procesos> <desde> <hasta>
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderFrames, selectComposition } from '@remotion/renderer';
const [esc = '1', proc = '2', desde = '330', hasta = '345'] = process.argv.slice(2);
const chromiumOptions = { gl: process.platform === 'linux' ? 'swangle' : 'angle' }, inputProps = { escala3d: Number(esc) };
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Noticias', inputProps, chromiumOptions });
let t1 = 0, n = 0;
await renderFrames({ serveUrl, composition, inputProps, chromiumOptions, imageFormat: 'jpeg', jpegQuality: 92, concurrency: Number(proc), frameRange: [Number(desde), Number(hasta)], outputDir: null, timeoutInMilliseconds: 120000, onStart: () => {}, onFrameBuffer: () => { n++; if (n === Number(proc)) t1 = Date.now(); }, onFrameUpdate: () => {} });
const s = (Date.now() - t1) / 1000 / (n - Number(proc));
console.log(`escala ${esc}, ${proc} procesos: ${s.toFixed(2)} s por cuadro -> ${(s * composition.durationInFrames / 60).toFixed(0)} min el video de ${(composition.durationInFrames / 30).toFixed(0)} s`);
process.exit(0);
