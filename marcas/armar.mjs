// Junta tres colecciones abiertas de logos en marcas/coleccion.json (solo se corre para actualizarla).
//   npm pack @lobehub/icons-static-svg @iconify-json/logos simple-icons @iconify-json/simple-icons   y descomprimir cada una
//   node marcas/armar.mjs <carpeta lobe/icons> <logos icons.json> <simple-icons icons.json> <simple-icons data/simple-icons.json>
// Los dibujos vienen de colecciones libres (MIT y CC0), pero cada logo es marca registrada de su dueño:
// se usan sin modificar y solo para decir de qué empresa habla la noticia.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { llave } from '../scripts/logos.mjs';

const [LOBE, LOGOS, SIMPLE, SIMPLE_DATOS] = process.argv.slice(2);
const lee = (f) => JSON.parse(readFileSync(f, 'utf8'));
const claro = (hex) => { const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.299 * r + 0.587 * g + 0.114 * b > 0.72; };
const col = {}; // llave -> { n: nombre, s: svg, f: fondo, o: origen }
const pon = (k, x, manda) => { if (k && (manda || !col[k])) col[k] = x; };

// 1. Simple Icons: un solo color, con el color oficial de la marca de fondo
const si = lee(SIMPLE).icons, datos = lee(SIMPLE_DATOS);
for (const d of Array.isArray(datos) ? datos : datos.icons) {
  const cuerpo = si[d.slug]?.body; if (!cuerpo) continue;
  const fondo = d.hex.toUpperCase(), tinta = claro(fondo) ? '#111111' : '#FFFFFF';
  const x = { n: d.title, f: `#${fondo}`, o: 'simple-icons', s: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${cuerpo.replaceAll('currentColor', tinta)}</svg>` };
  pon(llave(d.title), x); pon(llave(d.slug), x);
}
// 2. Logos a color (gilbarbara): solo los que son casi cuadrados, que son los que se leen como ícono
const lg = lee(LOGOS);
for (const [k, v] of Object.entries(lg.icons)) {
  const w = v.width ?? lg.width ?? 256, h = v.height ?? lg.height ?? 256, prop = w / h;
  if (prop < 0.62 || prop > 1.6) continue;
  const base = k.replace(/-icon$/, '');
  pon(llave(base), { n: base.replace(/(^|-)(\w)/g, (_, a, b) => (a ? ' ' : '') + b.toUpperCase()), f: '#FFFFFF', o: 'gilbarbara', s: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.left ?? 0} ${v.top ?? 0} ${w} ${h}">${v.body}</svg>` }, k.endsWith('-icon') || col[llave(base)]?.o !== 'gilbarbara');
}
// 3. LobeHub: marcas de IA, a color cuando existe
const arch = new Set(readdirSync(LOBE));
for (const f of arch) {
  if (!/^[a-z0-9]+\.svg$/.test(f)) continue;
  const k = f.slice(0, -4), color = arch.has(`${k}-color.svg`), svg = readFileSync(path.join(LOBE, color ? `${k}-color.svg` : f), 'utf8');
  const nombre = svg.match(/<title>([^<]+)<\/title>/)?.[1] ?? k;
  pon(llave(k), { n: nombre, f: '#FFFFFF', o: 'lobehub', s: svg.replace(/<title>[^<]*<\/title>/, '').replaceAll('currentColor', '#111111').replace(/ (height|width)="1em"/g, '').replace(/ style="[^"]*"/, '') }, true);
}
// 4. Las que las colecciones nuevas ya no traen o traen mal: [dibujo de Simple Icons, color de fondo, nombre]
const MANO = { amazon: ['amazon', 'FF9900', 'Amazon'], alexa: ['amazonalexa', '00CAFF', 'Alexa'], canva: ['canva', '00C4CC', 'Canva'], walmart: ['walmart', '0053E2', 'Walmart'], oracle: ['oracle', 'F80000', 'Oracle'], xbox: ['xbox', '107C10', 'Xbox'],
  nintendo: ['nintendo', 'E60012', 'Nintendo'], warnerbros: ['warnerbros', '004DB4', 'Warner Bros'], bbc: ['bbc', '000000', 'BBC'], outlook: ['microsoftoutlook', '0078D4', 'Outlook'], word: ['microsoftword', '2B579A', 'Word'], excel: ['microsoftexcel', '217346', 'Excel'],
  mercedes: ['mercedes', '242424', 'Mercedes'], zapier: ['zapier', 'FF4F00', 'Zapier'], lyft: ['lyft', 'FF00BF', 'Lyft'], instagram: ['instagram', 'FF0069', 'Instagram'], whatsapp: ['whatsapp', '25D366', 'WhatsApp'], amazonprime: ['amazonprime', '00A8E1', 'Amazon Prime'] };
for (const [k, [slug, hex, n]] of Object.entries(MANO)) if (si[slug]) pon(k, { n, f: `#${hex}`, o: 'simple-icons', s: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${si[slug].body.replaceAll('currentColor', k === 'amazon' ? '#111111' : '#FFFFFF')}</svg>` }, true); else console.log('no está', slug);
writeFileSync(path.join(import.meta.dirname, 'coleccion.json'), JSON.stringify(col));
console.log(Object.keys(col).length, 'marcas');
