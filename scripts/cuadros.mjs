// Saca cuadros sueltos y los junta en una hoja para revisarlos de un vistazo.
// Uso: node scripts/cuadros.mjs <salida.jpg> <escala> <cuadro> [cuadro...]
// Sin cuadros: el primero del video (la portada) y uno por cada tarjeta, ya que terminó de entrar.
import { mkdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import sharp from 'sharp';

const [salida = 'out/hoja.jpg', escala = '0.33', ...lista] = process.argv.slice(2);
const gl = process.platform === 'linux' ? 'swangle' : 'angle', chromiumOptions = { gl };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const nav = await openBrowser('chrome', { chromiumOptions });
const composition = await selectComposition({ serveUrl, id: 'Noticias', puppeteerInstance: nav, chromiumOptions });
const porTarjeta = () => {
  let desde = 0; const r = [0];
  for (const e of JSON.parse(readFileSync('src/dia/voz.json', 'utf8'))) {
    const c = [0, ...e.senales.filter((q) => q.que === 'sigue').map((q) => q.en), e.cuadros / 30];
    c.slice(0, -1).forEach((x, i) => { const d = c[i + 1] - x; r.push(desde + Math.round((x + (d > 1.9 ? 1.35 : d * 0.75)) * 30)); if (d > 3) r.push(desde + Math.round((x + d - 0.35) * 30)); });
    desde += e.cuadros;
  }
  return r;
};
const cuadros = lista.length ? lista.map(Number) : porTarjeta();
const imgs = new Array(cuadros.length);
let k = 0;
const obrero = async () => { while (k < cuadros.length) { const i = k++; const { buffer } = await renderStill({ serveUrl, composition, frame: Math.min(cuadros[i], composition.durationInFrames - 1), scale: Number(escala), imageFormat: 'jpeg', jpegQuality: 88, puppeteerInstance: nav, chromiumOptions, output: null, onBrowserLog: (l) => { if (l.type === 'error') console.log('navegador:', l.text.slice(0, 300)); } }); imgs[i] = buffer; } };
await Promise.all(Array.from({ length: Math.min(4, Math.max(1, cpus().length >> 1)) }, obrero));
await nav.close({ silent: true });
const { width: w, height: h } = await sharp(imgs[0]).metadata();
const col = Math.min(cuadros.length, cuadros.length > 10 ? 7 : 5), fil = Math.ceil(cuadros.length / col);
const partes = imgs.flatMap((input, i) => { const left = (i % col) * (w + 6), top = Math.floor(i / col) * (h + 6); return [{ input, left, top }, { input: Buffer.from(`<svg width="90" height="30"><rect width="90" height="30" fill="black" opacity="0.6"/><text x="6" y="22" font-size="21" fill="white" font-family="sans-serif">${cuadros[i]}</text></svg>`), left, top }]; });
mkdirSync(path.dirname(salida), { recursive: true });
await sharp({ create: { width: col * (w + 6), height: fil * (h + 6), channels: 3, background: '#222' } }).composite(partes).jpeg({ quality: 88 }).toFile(salida);
console.log(`${cuadros.length} cuadros -> ${salida} en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
