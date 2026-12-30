// La prueba de voces: tres voces de ElevenLabs se turnan, un reel cada una, y los números de Instagram dicen con cuál quedarse.
//   node scripts/voces.mjs              qué voz toca hoy y cómo va cada una
//   node scripts/voces.mjs elegir B     se queda esa (A, B, C o siempre) desde el siguiente video
//   node scripts/voces.mjs turnar       regresa a turnarlas
// guia/VOCES.json (ver VOCES.ejemplo.json) trae el id de cada voz y guarda desde cuándo se turnan, qué día se dan los resultados y si el dueño ya escogió.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { hoy } from './comun.mjs';

export const VOCES = { A: 'la más viva', B: 'la más suave', C: 'la más tranquila' };
const ORDEN = Object.keys(VOCES), F = 'guia/VOCES.json', lee = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')) ?? d; } catch { return d; } };
export const config = () => ({ desde: '2027-01-01', resultados: '2027-02-03', fija: null, ...lee(F, {}) });
const guarda = (f, x) => { writeFileSync(`${f}.tmp`, JSON.stringify(x, null, 1)); renameSync(`${f}.tmp`, f); };

/** Los reels de la prueba que sí se publicaron con una voz nueva, por fecha. numeros/reels.json los guarda para siempre. */
export const probados = () => { const { desde } = config(); return Object.entries(lee('numeros/reels.json', {})).filter(([d, r]) => d >= desde && ORDEN.includes(r.voz)).map(([dia, r]) => ({ dia, ...r })).sort((a, b) => a.dia.localeCompare(b.dia)); };
/** De quién es el turno número n. Cada tres reels salen las tres voces y nunca una dos días seguidos; el orden cambia para que a cada una le toquen
 *  parejo los días de la semana y los tipos de gancho, que también van dando vueltas: si no, ganaría la que cayó en buenos días. */
const TURNOS = '012120120201012012120120201201';
export const turno = (n) => ORDEN[TURNOS[n % TURNOS.length]];
/** La voz del video de hoy: 'A', 'B', 'C' o undefined (la de siempre). Un cambio al video de hoy no cambia la voz; un día sin reel no le quita su turno a nadie. */
export function vozDeHoy() {
  const c = config(), ya = lee('dia/voz-hoy.json');
  if (!process.env.ELEVENLABS_API_KEY || !ORDEN.every((v) => c.ids?.[v])) return undefined;
  if (c.fija) return VOCES[c.fija] ? c.fija : undefined;
  if (hoy() < c.desde) return undefined;
  if (ya?.fecha === hoy() && VOCES[ya.toca]) return ya.toca;
  return turno(probados().filter((r) => r.dia !== hoy()).length);
}
/** Anota qué voz tocaba hoy y con cuál quedó el video. */
export const anota = (toca, usada, motivo, guion) => guarda('dia/voz-hoy.json', { fecha: hoy(), toca, usada, guion, ...(motivo && { motivo }) });

// ---------- Resultados ----------
const media = (rs, k) => { const c = rs.filter((r) => Number.isFinite(r[k])), v = c.reduce((a, r) => a + r.vistas, 0); return v ? c.reduce((a, r) => a + r.vistas * r[k], 0) / v : undefined; };
const mediana = (xs) => { const o = [...xs].sort((a, b) => a - b), m = o.length >> 1; return !o.length ? undefined : o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
const porCien = (rs) => { const v = rs.reduce((a, r) => a + r.vistas, 0); return v ? (100 * rs.reduce((a, r) => a + r.inter, 0)) / v : undefined; };
/** ¿Podría ser suerte? Se revuelven las voces 4000 veces entre los mismos reels: qué tan seguido sale una ventaja así de grande sin que la voz tenga nada que ver. */
function suerte(rs, mide) {
  const ventaja = (vs) => { const n = ORDEN.map((v) => mide(rs.filter((_, i) => vs[i] === v))).filter(Number.isFinite).sort((a, b) => b - a); return n.length < 2 ? 0 : n[0] - n[1]; };
  const real = ventaja(rs.map((r) => r.voz)); let s = 7, veces = 0; const azar = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let k = 0; k < 4000; k++) { const v = rs.map((r) => r.voz); for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } if (ventaja(v) >= real - 1e-9) veces++; }
  return veces / 4000;
}
/** Junta los números de cada voz. Todos los reels se comparan a la misma edad, tres días (los guarda publisher/metricas.py): si no, los primeros ganarían solo por viejos. */
export function resultados(reels) {
  const rs = reels.filter((r) => ORDEN.includes(r.voz) && r.a3?.vistas > 0).map((r) => ({ voz: r.voz, dia: r.dia, vistas: r.a3.vistas, seg: r.a3.visto === undefined ? undefined : r.a3.visto / (r.a3.visto > 300 ? 1000 : 1), salto: r.a3.salto, inter: ['likes', 'comentarios', 'enviados', 'guardados'].reduce((a, k) => a + (r.a3[k] ?? 0), 0) }));
  const filas = ORDEN.map((v) => { const c = rs.filter((r) => r.voz === v); return { voz: v, reels: c.length, vistas: mediana(c.map((r) => r.vistas)), inter: c.reduce((a, r) => a + r.inter, 0), porCien: porCien(c), seg: media(c, 'seg'), salto: media(c, 'salto') }; });
  if (filas.some((f) => f.reels < 3)) return { filas, reels: rs.length };
  const gana = (k) => [...filas].sort((a, b) => (b[k] ?? -1) - (a[k] ?? -1))[0].voz, i = { voz: gana('porCien'), azar: suerte(rs, porCien) }, s = { voz: gana('seg'), azar: suerte(rs, (c) => media(c, 'seg')) };
  return { filas, reels: rs.length, inter: i, seg: s };
}
const num = (x, d = 0) => (x === undefined ? '—' : x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }));
/** Los resultados en palabras, para el dueño. */
export function cuenta(reels) {
  const r = resultados(reels), n = (v) => `la ${v} (${VOCES[v]})`;
  const tabla = r.filas.filter((f) => f.reels).map((f) => `- ${f.voz}, ${VOCES[f.voz]}: ${f.reels} ${f.reels === 1 ? 'reel' : 'reels'}, ${num(f.porCien, 1)} interacciones por cada 100 vistas, lo ven ${num(f.seg, 1)} s, ${num(f.vistas)} vistas en un reel normal`);
  if (!tabla.length) return 'Todavía no hay reels de la prueba con tres días de publicados.';
  if (!r.inter) return ['Así van las voces (cada reel, a los tres días de publicado):', ...tabla, 'Son muy pocos reels todavía para comparar.'].join('\n');
  const claro = (x) => x.azar < 0.1, fin = claro(r.inter) ? `En interacciones gana ${n(r.inter.voz)}, y la diferencia es clara.${claro(r.seg) && r.seg.voz !== r.inter.voz ? ` Ojo: ${n(r.seg.voz)} es la que más rato se queda viendo la gente.` : ''}`
    : claro(r.seg) ? `En interacciones van muy parejas. Donde sí hay diferencia clara es en el tiempo que la ven: gana ${n(r.seg.voz)}.`
    : `En interacciones va arriba ${n(r.inter.voz)}, pero la ventaja es tan chica que puede ser suerte.`;
  return ['Así van las voces (cada reel, a los tres días de publicado):', ...tabla, fin].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  process.chdir(path.resolve(import.meta.dirname, '..'));
  const [orden, cual] = process.argv.slice(2), c = config(), di = (v) => (v ? `la ${v} (${VOCES[v]})` : 'la de siempre (Alex)');
  if (orden === 'elegir') {
    if (!VOCES[cual] && cual !== 'siempre') { console.log('Falta decir cuál: A, B, C o siempre.'); process.exit(1); }
    guarda(F, { ...c, fija: cual }); console.log(`Listo: desde el siguiente video la voz es ${di(VOCES[cual] && cual)}.`);
  } else if (orden === 'turnar') { guarda(F, { ...c, fija: null }); console.log(`Listo: se turnan las tres. Al siguiente video le toca ${di(vozDeHoy())}.`); } else {
    const raw = lee('numeros/instagram.json')?.reels ?? [], reg = probados(), con = reg.map((r) => ({ ...r, a3: raw.find((x) => x.codigo && x.codigo === r.codigo)?.a3 }));
    console.log([c.fija ? `el dueño ya escogió: ${di(VOCES[c.fija] && c.fija)}.` : hoy() < c.desde ? `La prueba empieza el ${c.desde}. Hasta entonces, ${di()}.` : `Hoy toca ${di(vozDeHoy())}. Van ${reg.length} reels publicados con las voces nuevas.`, ...(reg.length ? [cuenta(con)] : [])].join('\n'));
  }
}
