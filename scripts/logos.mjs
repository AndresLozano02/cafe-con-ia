// Logos de marcas para el video.
//   node scripts/logos.mjs OpenAI "Google DeepMind" Friend=friend.com    dice si están y deja una hoja en out/logos.jpg
// Si una marca no está en la colección, su icono se baja de su sitio oficial (Nombre=dominio, o "sitios" en el guion).
// Los usa validar.mjs: junta los que pide dia/guion.json y los deja listos en src/dia/marcas.json.
import { lookup } from 'node:dns/promises';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const llave = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\+/g, 'plus').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const BAJADOS = `${RAIZ}/marcas/bajados`;
let col, mano, sitios;
const carga = () => { col ??= existsSync(`${RAIZ}/marcas/coleccion.json`) ? JSON.parse(readFileSync(`${RAIZ}/marcas/coleccion.json`, 'utf8')) : {}; // sin la colección salen mosaicos con el nombre
  mano ??= JSON.parse(readFileSync(`${RAIZ}/marcas/ajustes.json`, 'utf8')); sitios ??= JSON.parse(readFileSync(`${RAIZ}/marcas/sitios.json`, 'utf8')); };

/** Busca una marca por su nombre exacto (o un alias). Nunca adivina: un logo equivocado es peor que ninguno. */
export const busca = (nombre) => {
  carga();
  const k = llave(nombre), a = mano[k] ?? {}, x = col[a.es ?? k];
  if (!x) return existsSync(`${BAJADOS}/${k}.png`) ? { n: nombre, bajado: `${BAJADOS}/${k}.png` } : undefined;
  return { ...x, n: a.n ?? (llave(x.n) === k ? x.n : nombre), f: a.f ?? x.f, s: x.s, lado: a.lado };
};
/** ¿Está en la colección de marcas grandes? (las que se bajan de su sitio suelen ser poco conocidas) */
export const deColeccion = (n) => { const x = busca(n); return !!x && !x.bajado; };
const sitioDe = (n) => { carga(); return sitios[llave(n)]; };
export const parecidas = (nombre) => { carga(); const k = llave(nombre); return k.length < 3 ? [] : [...new Set(Object.entries(col).filter(([q]) => q.startsWith(k) || (k.startsWith(q) && q.length > 3)).map(([, x]) => x.n))].slice(0, 8); };

/** Mosaico cuadrado de 512 px con el fondo de la marca y el logo centrado. */
export const mosaico = async (x, lado = 512) => {
  const { default: sharp } = await import('sharp');
  if (x.bajado) return sharp(x.bajado).resize(lado, lado).png({ compressionLevel: 9 }).toBuffer();
  const crudo = await sharp(Buffer.from(x.s), { density: 1200 }).resize(1024, 1024, { fit: 'inside' }).png().toBuffer();
  const justo = await sharp(crudo).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).png().toBuffer().catch(() => crudo), r = await sharp(justo).metadata(), prop = r.width / r.height;
  const caja = Math.round(lado * (x.lado ?? (prop > 1.7 ? 0.8 : prop > 1.25 ? 0.7 : 0.62))); // los letreros anchos ocupan más para que se lean
  const logo = await sharp(justo).resize(caja, caja, { fit: 'inside' }).png().toBuffer(), m = await sharp(logo).metadata();
  return sharp({ create: { width: lado, height: lado, channels: 4, background: x.f } }).composite([{ input: logo, left: Math.round((lado - m.width) / 2), top: Math.round((lado - m.height) / 2) }]).png({ compressionLevel: 9 }).toBuffer();
};
// ---------- Icono oficial del sitio de la empresa ----------
const PRIVADA = /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.|^(::1?$|f[cd]|fe80)/i;
/** Pide una dirección pública por https, siguiendo hasta 4 saltos. Nunca toca la red interna del servidor. */
const pide = async (url, max = 3e6) => {
  let u = new URL(url);
  for (let i = 0; i < 5; i++) {
    if (u.protocol !== 'https:' || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname) || (await lookup(u.hostname, { all: true })).some((d) => PRIVADA.test(d.address))) throw new Error('dirección no permitida');
    const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(9000), headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36', accept: 'text/html,image/*,*/*;q=0.8' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    if (!r.ok) throw new Error(`respondió ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) throw new Error('pesa demasiado');
    return { b, url: u };
  }
  throw new Error('demasiados saltos');
};
/** Un .ico trae varias imágenes; se usa la más grande si es PNG. */
const deIco = (b) => { if (b.readUInt32LE(0) !== 0x00010000) return b; let m = null; for (let i = 0; i < b.readUInt16LE(4); i++) { const e = 6 + i * 16, largo = b.readUInt32LE(e + 8), en = b.readUInt32LE(e + 12); if (b.readUInt32BE(en) === 0x89504e47 && (!m || largo > m.length)) m = b.subarray(en, en + largo); } return m ?? b; };
/** Baja el icono con el que la propia empresa se presenta (el de su app o su pestaña) y lo guarda para otros días. */
export const baja = async (nombre, sitio) => {
  const { default: sharp } = await import('sharp'), host = String(sitio).trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  let html = '', raiz = new URL(`https://${host}/`);
  try { const p = await pide(raiz.href, 6e6); html = p.b.toString('utf8'); raiz = p.url; } catch { /* algunos sitios no dejan ver la portada, pero sí su icono */ }
  const at = (t, a) => t.match(new RegExp(`${a}\\s*=\\s*["']([^"']+)`, 'i'))?.[1] ?? '', cand = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).filter((t) => /icon/i.test(at(t, 'rel')) && at(t, 'href') && !/mask/i.test(at(t, 'rel'))).map((t) => { const l = Number(at(t, 'sizes').match(/\d+/)?.[0] ?? 0), svg = /svg/i.test(at(t, 'type') + at(t, 'href')); return { h: at(t, 'href').replace(/&amp;/g, '&'), v: /apple/i.test(at(t, 'rel')) ? 1000 + l : svg ? 900 : l }; }).sort((a, b) => b.v - a.v).map((x) => x.h);
  for (const h of [...cand.slice(0, 4), '/apple-touch-icon.png', `https://www.google.com/s2/favicons?domain=${host}&sz=256`, '/favicon.ico']) {
    try {
      const b = h.startsWith('data:') ? Buffer.from(h.split(',')[1], /;base64/.test(h) ? 'base64' : 'utf8') : (await pide(new URL(h, raiz).href)).b, img = deIco(b), svg = /<svg/i.test(img.subarray(0, 600).toString('utf8'));
      const { data, info } = await sharp(img, svg ? { density: 900 } : {}).resize(512, 512, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), orig = svg ? { width: 512, height: 512 } : await sharp(img).metadata();
      if (Math.max(orig.width, orig.height) < 90) continue; // borroso en grande
      // Si trae fondo propio se usa tal cual; si es transparente, va sobre blanco (o sobre oscuro cuando el logo es claro)
      let vacio = 0, luz = 0, n = 0; for (let i = 0; i < data.length; i += 4) { if (data[i + 3] < 128) vacio++; else { luz += 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; n++; } }
      if (n < 400) continue;
      const suelto = vacio / (data.length / 4) > 0.24, lado = suelto ? 340 : 512, fondo = suelto && luz / n > 205 ? '#14213D' : '#FFFFFF', crudo = sharp(data, { raw: info }), logo = await (suelto ? crudo.trim({ threshold: 1 }).resize(lado, lado, { fit: 'inside' }) : crudo.resize(lado, lado, { fit: 'cover' })).png().toBuffer();
      mkdirSync(BAJADOS, { recursive: true });
      await sharp({ create: { width: 512, height: 512, channels: 4, background: fondo } }).composite([{ input: logo, gravity: 'center' }]).png().toFile(`${BAJADOS}/${llave(nombre)}.png`);
      return true;
    } catch { /* el siguiente */ }
  }
  return false;
};

/** Marcas que menciona un guion, en orden y sin repetir. */
export const marcasDe = (g) => [...new Set((g.escenas ?? []).flatMap((e) => [...(e.marcas ?? []), e.marca_objeto, ...(e.tarjetas ?? []).flatMap((t) => [...(t.marcas ?? []), t.a?.marca, t.b?.marca])]).filter(Boolean))];
/** Deja en src/dia/marcas.json los logos del guion. Devuelve los nombres que no están en la colección. */
export const preparar = async (g, destino = `${RAIZ}/src/dia/marcas.json`) => {
  const sin = [], sale = {};
  await Promise.all(marcasDe(g).map((n) => { const de = g.sitios?.[n] ?? sitioDe(n); return !busca(n) && de ? baja(n, de) : 0; }));
  for (const n of marcasDe(g)) { const x = busca(n); if (!x) sin.push(n); sale[n] = x ? { fondo: x.f ?? '#FFFFFF', img: `data:image/png;base64,${(await mosaico(x)).toString('base64')}` } : { fondo: '#14213D' }; } // sin logo: sale un mosaico con el nombre
  const txt = JSON.stringify(sale);
  mkdirSync(path.dirname(destino), { recursive: true });
  if (!existsSync(destino) || readFileSync(destino, 'utf8') !== txt) writeFileSync(destino, txt);
  return sin;
};

if (process.argv[1]?.endsWith('logos.mjs')) {
  const lista = process.argv.slice(2), hay = [];
  await Promise.all(lista.map((q) => { const [n, sitio] = q.split('='), de = sitio ?? sitioDe(n); return !busca(n) && de ? baja(n, de) : 0; }));
  for (const pedido of lista) { const [n, sitio] = pedido.split('='), x = busca(n), de = sitio ?? sitioDe(n); if (x) { hay.push([n, x]); console.log(`SÍ  ${n}${x.bajado ? `  (de su sitio; míralo en la hoja antes de usarlo)` : ''}`); } else console.log(`NO  ${n}${parecidas(n).length ? `  (se parecen: ${parecidas(n).join(', ')})` : ''}${de ? '' : `  prueba con su sitio oficial: "${n}=dominio.com"`}`); }
  if (hay.length) {
    const { default: sharp } = await import('sharp');
    const L = 150, H = 190, colu = Math.min(12, hay.length), capas = [];
    for (const [i, [n, x]] of hay.entries()) { const left = (i % colu) * (L + 10) + 5, top = Math.floor(i / colu) * H + 5; capas.push({ input: await sharp(await mosaico(x)).resize(L, L).png().toBuffer(), left, top }, { input: Buffer.from(`<svg width="${L}" height="34"><text x="${L / 2}" y="22" font-size="17" text-anchor="middle" fill="white" font-family="sans-serif">${n.replace(/[<&]/g, '')}</text></svg>`), left, top: top + L }); }
    mkdirSync('out', { recursive: true });
    await sharp({ create: { width: colu * (L + 10), height: Math.ceil(hay.length / colu) * H + 5, channels: 3, background: '#445' } }).composite(capas).jpeg({ quality: 88 }).toFile('out/logos.jpg');
    console.log('Hoja: out/logos.jpg');
  }
}
