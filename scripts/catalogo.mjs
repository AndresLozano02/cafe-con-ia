// Hojas con todas las piezas de la plantilla -> catalogo/*.jpg   Uso: node scripts/catalogo.mjs [mundos objetos gestos accesorios tarjetas] | objeto:<nombre>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import sharp from 'sharp';
import { ACCESORIOS, GESTOS, MUNDOS, OBJETOS } from './piezas.mjs';
import { preparar } from './logos.mjs';

const pide = process.argv.slice(2), chromiumOptions = { gl: process.platform === 'linux' ? 'swangle' : 'angle' };
const HOJAS = {
  mundos: MUNDOS.map((m, i) => ({ nombre: m, frame: 75, props: { mundo: m, gesto: ['saluda', 'explica', 'arriba'][i % 3] } })),
  objetos: OBJETOS.flatMap((o, i) => [40, 74].map((frame) => ({ nombre: frame === 40 ? o : `${o} +accion`, frame, props: { mundo: ['pradera', 'desierto', 'playa', 'nieve'][i % 4], objeto: o, ...(o.startsWith('logo') ? { marca: 'OpenAI', marcas: ['OpenAI', 'Google', 'Claude'] } : {}) } }))),
  gestos: GESTOS.map((g, i) => ({ nombre: g, frame: 34, props: { mundo: ['pradera', 'playa'][i % 2], gesto: g } })),
  accesorios: ACCESORIOS.map((a, i) => ({ nombre: a, frame: 40, props: { mundo: ['nieve', 'pradera'][i % 2], accesorios: [a], gesto: 'saluda' } })),
  tarjetas: [
    ['titulo con logo', { titulo: 'Usaron a *Stephen King*', marcas: ['Grammarly'] }], ['texto', { tarjeta: { tipo: 'texto', texto: '¡Pero *no inventó*!' } }], ['dato', { tarjeta: { tipo: 'dato', antes: '$', numero: 3.5, despues: ' M', texto: 'de dólares, como máximo' } }],
    ['marcas (1)', { tarjeta: { tipo: 'marcas', marcas: ['Claude'], texto: 'lo hizo en un día' } }], ['marcas (2)', { tarjeta: { tipo: 'marcas', marcas: ['Google', 'OpenAI'], signo: 'vs' } }], ['marcas (3)', { tarjeta: { tipo: 'marcas', marcas: ['Google', 'OpenAI', 'Claude'], signo: '+', texto: 'los tres dijeron que sí' } }], ['marcas (4)', { tarjeta: { tipo: 'marcas', marcas: ['Google', 'OpenAI', 'Claude', 'Nvidia'] } }],
    ['compara', { tarjeta: { tipo: 'compara', a: { marca: 'Friend', texto: '1 mes' }, b: { marca: 'ChatGPT', texto: '4 años' }, signo: '=' } }], ['compara sin logo', { tarjeta: { tipo: 'compara', a: { texto: 'Consejo de IA' }, b: { texto: 'Con nombre de Stephen King' }, signo: '→' } }],
    ['titular', { tarjeta: { tipo: 'titular', medio: 'TechCrunch', texto: 'El collar de IA Friend ya hace mandados, por $999 al mes', resalta: 'ya hace mandados', fecha: '22 dic' } }], ['lista', { tarjeta: { tipo: 'lista', puntos: ['Te escucha', 'Te aconseja', 'Compra por ti'] } }], ['sello rojo', { tarjeta: { tipo: 'sello', texto: 'Sin permiso' } }], ['sello verde', { tarjeta: { tipo: 'sello', texto: 'Es real', color: 'verde' } }],
  ].map(([nombre, props], i) => ({ nombre, frame: 52, arriba: true, props: { mundo: ['pradera', 'ciudad', 'playa'][i % 3], gesto: ['explica', 'arriba', 'sorpresa'][i % 3], marcas: ['Friend'], ...props } })),
};
const uno = pide.find((x) => x.startsWith('objeto:'))?.slice(7);
const hojas = uno ? { [`objeto-${uno}`]: [20, 40, 52, 58, 74, 100].map((frame) => ({ nombre: `${uno} ${frame}`, frame, props: { mundo: 'pradera', objeto: uno } })) } : Object.fromEntries(Object.entries(HOJAS).filter(([k]) => !pide.length || pide.includes(k)));
const t0 = Date.now();
// Los logos de muestra, junto con los del guion de hoy, que se quedan como estaban
const DE_HOY = existsSync('src/dia/marcas.json') ? readFileSync('src/dia/marcas.json') : '{}', muestras = [...new Set(Object.values(hojas).flat().flatMap((x) => [x.props.marca, ...(x.props.marcas ?? []), ...(x.props.tarjeta?.marcas ?? []), x.props.tarjeta?.a?.marca, x.props.tarjeta?.b?.marca]).filter(Boolean))];
if (muestras.length) { await preparar({ escenas: [{ marcas: muestras }] }); writeFileSync('src/dia/marcas.json', JSON.stringify({ ...JSON.parse(DE_HOY), ...JSON.parse(readFileSync('src/dia/marcas.json', 'utf8')) })); }
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
if (muestras.length) writeFileSync('src/dia/marcas.json', DE_HOY);
const nav = await openBrowser('chrome', { chromiumOptions });
const composition = await selectComposition({ serveUrl, id: 'Catalogo', puppeteerInstance: nav, chromiumOptions });
mkdirSync('catalogo', { recursive: true });
for (const [hoja, lista] of Object.entries(hojas)) {
  const esc = lista.length > 12 ? 0.2 : 0.28, imgs = []; let k = 0;
  await Promise.all(Array.from({ length: Math.min(4, Math.max(1, cpus().length >> 1)) }, async () => {
    while (k < lista.length) { const i = k++, x = lista[i]; const { buffer } = await renderStill({ serveUrl, composition: { ...composition, props: x.props }, inputProps: x.props, frame: x.frame, scale: esc, imageFormat: 'jpeg', jpegQuality: 88, puppeteerInstance: nav, chromiumOptions, output: null, onBrowserLog: (l) => { if (l.type === 'error') console.log(`${x.nombre}:`, l.text.slice(0, 200)); } }); imgs[i] = await sharp(buffer).extract({ left: 0, top: Math.round(1920 * esc * (x.arriba ? 0.09 : 0.2)), width: Math.round(1080 * esc), height: Math.round(1920 * esc * 0.6) }).toBuffer(); }
  }));
  const { width: w, height: h } = await sharp(imgs[0]).metadata(), col = Math.min(lista.length, Math.floor(2000 / (w + 6))), fil = Math.ceil(lista.length / col);
  const capas = imgs.flatMap((input, i) => { const left = (i % col) * (w + 6), top = Math.floor(i / col) * (h + 6); return [{ input, left, top }, { input: Buffer.from(`<svg width="${w}" height="24"><rect width="${w}" height="24" fill="black" opacity="0.65"/><text x="6" y="17" font-size="15" fill="white" font-family="sans-serif">${lista[i].nombre}</text></svg>`), left, top: lista[i].arriba ? top + h - 24 : top }]; });
  await sharp({ create: { width: col * (w + 6), height: fil * (h + 6), channels: 3, background: '#222' } }).composite(capas).jpeg({ quality: 86 }).toFile(`catalogo/${hoja}.jpg`);
  console.log(`catalogo/${hoja}.jpg: ${lista.length} piezas, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await nav.close({ silent: true });
process.exit(0);
