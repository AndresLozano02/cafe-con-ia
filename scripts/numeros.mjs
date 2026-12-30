// Cruza lo que Instagram dice de cada reel (numeros/instagram.json, lo deja la VM a las 4:45) con el gancho que llevaba.
//   node scripts/numeros.mjs            escribe guia/NUMEROS.md (lo lee Claude Code antes del guion) y numeros/hoy.json (el renglón para el dueño)
//   node scripts/numeros.mjs --resumen  lo que el agente le contesta al dueño cuando pregunta cómo van los videos
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { hoy } from './comun.mjs';
import { FORMULAS } from './piezas.mjs';
import { config, cuenta as cuentaVoces, probados } from './voces.mjs';

process.chdir(path.resolve(import.meta.dirname, '..'));
const HOY = hoy(), lee = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')) ?? d; } catch { return d; } };
const limpia = (t = '') => t.replace(/\{[^}]*\}/g, '').replace(/\[([^|\]]*)\|[^\]]*\]/g, '$1').replace(/\s+/g, ' ').replace(/ ([.,!?])/g, '$1').trim();
const diaDe = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey' }).format(new Date(iso));
const hace = (d) => Math.round((Date.parse(HOY) - Date.parse(d)) / 864e5);
const dicho = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', ...(hace(d) > 8 && { month: 'long' }), timeZone: 'UTC' }).replace(',', '');
const mes = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('es-MX', { month: 'long', timeZone: 'UTC' });
mkdirSync('numeros', { recursive: true });

// ---------- 1. Qué gancho llevaba cada reel ----------
// listo/ solo guarda 14 días; aquí se queda anotado para siempre
const reg = lee('numeros/reels.json', {});
for (const d of existsSync('listo') ? readdirSync('listo') : []) {
  const p = lee(`listo/${d}/publicado.json`), e = lee(`listo/${d}/guion.json`)?.escenas;
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || !p?.hecho || !e?.length) continue;
  reg[d] = { ...reg[d], codigo: p.link?.match(/\/(?:reel|p)\/([\w-]+)/)?.[1] ?? reg[d]?.codigo, formato: e.some((x) => x.id === 'n1b') ? 2 : 1, formula: e[0].formula, cierre: e.at(-1).objeto, gancho: limpia(e[0].voz), voz: lee(`listo/${d}/voz.json`)?.usada ?? reg[d]?.voz };
}

// ---------- 2. Sus números ----------
const raw = lee('numeros/instagram.json'), falla = lee('numeros/error.json'), crudos = raw?.reels ?? [];
// Instagram no documenta las unidades. El 23-dic-2026 el salto venía de 0 a 100 y el tiempo en milisegundos; se comprueba por si un día cambian
const deUno = crudos.some((r) => r.salto > 0) && !crudos.some((r) => r.salto > 1), enMs = crudos.some((r) => r.visto > 300);
const reels = crudos.map((r) => {
  const dia = diaDe(r.publicado), clave = Object.keys(reg).find((d) => reg[d].codigo === r.codigo) ?? (reg[dia] && !reg[dia].codigo ? dia : undefined);
  if (clave) reg[clave].codigo = r.codigo;
  const salto = r.salto === undefined ? undefined : r.salto * (deUno ? 100 : 1), seg = r.visto === undefined ? undefined : r.visto / (enMs ? 1000 : 1);
  // Los datos tardan hasta 48 horas en completarse: antes de eso no cuentan para comparar
  return { formato: 0, ...reg[clave], ...r, dia, salto, seg, medido: salto !== undefined && r.vistas > 0 && Date.parse(raw.leido) - Date.parse(r.publicado) >= 45 * 36e5 };
}).sort((a, b) => b.publicado.localeCompare(a.publicado));
writeFileSync('numeros/reels.json', JSON.stringify(reg, null, 1));
const medidos = reels.filter((r) => r.medido), nuevos = medidos.filter((r) => r.formato === 2 && FORMULAS.includes(r.formula));
/** Promedio que pesa más los reels con más vistas. */
const media = (xs, k) => { const c = xs.filter((r) => r[k] !== undefined), v = c.reduce((a, r) => a + r.vistas, 0); return v ? c.reduce((a, r) => a + r.vistas * r[k], 0) / v : undefined; };
// Los reels de antes del robot dicen si de verdad mejoramos. La lectura diaria solo trae los últimos 45 días: se anotan cuando aparecen y se quedan
const inicio = Object.keys(reg).sort()[0] ?? HOY, previos = medidos.filter((r) => r.dia < inicio), propios = medidos.filter((r) => r.dia >= inicio);
let antes = lee('numeros/antes.json');
if (previos.length > (antes?.reels ?? 0)) writeFileSync('numeros/antes.json', JSON.stringify(antes = { reels: previos.length, desde: previos.at(-1).dia, hasta: previos[0].dia, salto: media(previos, 'salto'), seg: media(previos, 'seg') }, null, 1));
const deAntes = antes && `los ${antes.reels} reels de antes del robot (${[...new Set([mes(antes.desde), mes(antes.hasta)])].join(' y ')})`;

// ---------- 3. Qué fórmula toca hoy ----------
const h = lee('historial.json', []).filter((x) => x.formula && x.fecha !== HOY && hace(x.fecha) <= 60);
const ayer = h.at(-1)?.formula, libres = FORMULAS.filter((f) => f !== ayer), usos = (f) => h.filter((x) => x.formula === f).length, con = (f) => nuevos.filter((r) => r.formula === f);
const general = media(nuevos, 'salto');
// Con pocas vistas el promedio de una fórmula engaña: se acerca al general como si trajera 200 vistas normales de más
const nota = (f) => { const c = con(f), v = c.reduce((a, r) => a + r.vistas, 0); return (c.reduce((a, r) => a + r.vistas * r.salto, 0) + 200 * general) / (v + 200); };
const menosUsadas = (de, n) => { const min = Math.min(...de.map(usos)), x = de.filter((f) => usos(f) === min); return x.length >= n ? x : [...de].sort((a, b) => usos(a) - usos(b)).slice(0, n); };
let tocan, motivo;
if (FORMULAS.some((f) => con(f).length < 2)) { tocan = menosUsadas(libres, 2); motivo = 'todavía se prueban parejo: hacen falta al menos dos reels medidos de cada tipo para poder comparar'; } else {
  const orden = [...libres].sort((a, b) => nota(a) - nota(b));
  if (Math.floor(Date.parse(HOY) / 864e5) % 3 === 0) { tocan = menosUsadas(orden.slice(1), 2); motivo = 'uno de cada tres días les toca a los tipos menos usados'; } else { tocan = orden.slice(0, 3); motivo = 'son los tipos que menos gente pierden en los primeros 3 segundos'; }
}

// ---------- 4. Lo que lee Claude Code ----------
const pc = (n) => (n === undefined ? '—' : `${Math.round(n)}%`), s = (n) => (n === undefined ? '—' : `${n.toFixed(1)} s`);
const renglon = (r) => `- ${pc(r.salto)} se fue, lo vieron ${s(r.seg)}: "${r.gancho}" (${r.formula}, ${r.dia}, ${r.vistas} vistas)`;
const mejores = [...nuevos].sort((a, b) => a.salto - b.salto), uno = medidos.filter((r) => r.formato === 1);
writeFileSync('guia/NUMEROS.md', `# Cómo les ha ido a nuestros reels
Lo escribe scripts/numeros.mjs cada mañana. ${raw ? `Números de Instagram leídos el ${raw.leido.slice(0, 10)}.` : 'Los números de Instagram todavía no están conectados.'}

## El gancho de hoy
Fórmulas que tocan: ${tocan.map((f) => `\`${f}\``).join(', ')}. Escoge la que mejor le quede a la noticia principal. Motivo: ${motivo}.
Si de verdad ninguna le queda, usa otra${ayer ? `, menos \`${ayer}\`, que fue la de ayer` : ''}. Un buen gancho sobre una buena noticia vale más que cumplir la lista.
${antes || uno.length ? `
## De dónde venimos
${[antes && `- Con ${deAntes} se iba ${pc(antes.salto)} en los primeros 3 segundos y los veían ${s(antes.seg)}.`, uno.length && `- Con los primeros del robot, todavía sin estas reglas, se iba ${pc(media(uno, 'salto'))} y los veían ${s(media(uno, 'seg'))}. Hay que mejorar eso.`].filter(Boolean).join('\n')}
` : ''}${nuevos.length ? `
## Por fórmula (mientras menos se van en los primeros 3 segundos, mejor)
| Fórmula | Reels medidos | Se van en 3 s | Lo ven |
|---|---|---|---|
${FORMULAS.filter((f) => con(f).length).sort((a, b) => nota(a) - nota(b)).map((f) => `| \`${f}\` | ${con(f).length} | ${pc(media(con(f), 'salto'))} | ${s(media(con(f), 'seg'))} |`).join('\n')}
En general se va ${pc(general)} y lo ven ${s(media(nuevos, 'seg'))}.

## Los ganchos que mejor retuvieron
${mejores.slice(0, 3).map(renglon).join('\n')}
${mejores.length > 5 ? `
## Los que más gente perdieron
${mejores.slice(-3).reverse().map(renglon).join('\n')}
` : ''}
Busca en qué se parecen los buenos (largo, tema, objeto, qué duda dejan) y úsalo; no copies las frases. Con pocos reels es una pista, no una regla: también cuenta qué tan buena era la noticia.
` : ''}`);

// ---------- 5. Lo que lee el dueño ----------
const n = (x = 0, uno, varios) => `${x.toLocaleString('es-MX')} ${x === 1 ? uno : varios}`, vistas = (r) => n(r.vistas, 'vista', 'vistas');
/** Un número solo no dice nada: se compara con los demás del robot o, mientras hay pocos, con los de antes. */
const vara = (r) => { const o = propios.filter((x) => x !== r); return o.length >= 5 ? ` (lo normal en los tuyos es ${pc(media(o, 'salto'))})` : antes ? ` (con los de antes del robot era ${pc(antes.salto)})` : ''; };
const cuenta = (r) => `${vistas(r)}${r.vistas < 30 ? ', muy pocas para sacar conclusiones' : ''}; ${pc(r.salto)} se fue en los primeros 3 segundos${vara(r)}${r.seg === undefined ? '' : ` y lo vieron ${Math.round(r.seg)} segundos en promedio`}`;
const ultimo = medidos.find((r) => hace(r.dia) <= 4), semana = medidos.filter((r) => hace(r.dia) <= 9 && r.gancho).sort((a, b) => a.salto - b.salto), renglones = [];
if (falla?.pide_clave) renglones.push('Ya no pude leer los números de Instagram: hace falta conectarlos otra vez con una clave nueva de Meta.');
else if (raw && Date.now() - Date.parse(raw.leido) > 3 * 864e5) renglones.push(`Los números de Instagram no se leen desde el ${dicho(diaDe(raw.leido))}${falla?.motivo ? ` (${falla.motivo})` : ''}.`);
else if (ultimo) {
  renglones.push(`Números del reel del ${dicho(ultimo.dia)}: ${cuenta(ultimo)}.`);
  if (new Date(`${HOY}T12:00:00Z`).getUTCDay() === 1 && semana.length > 2) renglones.push(`El gancho que mejor retuvo en la semana: "${semana[0].gancho}" (${pc(semana[0].salto)} se fue). El que más gente perdió: "${semana.at(-1).gancho}" (${pc(semana.at(-1).salto)}).`);
}
// Prueba de voces: los resultados se cuentan una vez, el primer día que haya video desde la fecha de guia/VOCES.json
const cv = config();
if (!cv.fija && raw && HOY >= cv.resultados && (!cv.contado || cv.contado === HOY) && probados().length) {
  renglones.push('', 'Terminó la prueba de voces.', cuentaVoces(reels.filter((r) => r.dia >= cv.desde)), 'Dime con cuál te quedas (14, 15, 16 o la de siempre). Mientras, se siguen turnando.');
  if (cv.contado !== HOY) writeFileSync('guia/VOCES.json', JSON.stringify({ ...cv, contado: HOY }, null, 1));
}
writeFileSync('numeros/hoy.json', JSON.stringify({ fecha: HOY, tocan, motivo, mensaje: renglones.join('\n') }, null, 1));

if (process.argv.includes('--resumen')) {
  const dichas = { numero: 'número', contraste: 'contraste', error: 'error común', resultado: 'empezar por el final', promesa: 'promesa', pregunta: 'pregunta' };
  const mejor = nuevos.length ? FORMULAS.filter((f) => con(f).length).sort((a, b) => nota(a) - nota(b))[0] : undefined;
  console.log(!raw ? 'Los números de Instagram todavía no están conectados.' : [
    ...(falla?.motivo ? [`Ojo: la última lectura falló (${falla.motivo}). Estos son los últimos que hay, del ${dicho(diaDe(raw.leido))}.`] : []),
    `Así van los últimos reels${raw.cuenta?.seguidores === undefined ? '' : ` (${raw.cuenta.seguidores.toLocaleString('es-MX')} seguidores)`}:`,
    ...reels.filter((r) => r.dia >= inicio).slice(0, 7).map((r) => (r.vistas === undefined ? `- ${dicho(r.dia)}: Instagram no da números de este` : `- ${dicho(r.dia)}: ${vistas(r)}, ${pc(r.salto)} se fue en 3 s, lo ven ${s(r.seg)}, ${n(r.enviados, 'envío', 'envíos')}, ${n(r.guardados, 'guardado', 'guardados')}${r.medido ? '' : ' (todavía incompleto)'}`)),
    ...(antes ? [`Para comparar: con ${deAntes} se iba ${pc(antes.salto)} en 3 s y los veían ${s(antes.seg)}.`] : []),
    ...(mejor ? [`Tipo de gancho que mejor retiene hasta ahora: ${dichas[mejor]} (${pc(media(con(mejor), 'salto'))} se va, con ${con(mejor).length} ${con(mejor).length === 1 ? 'reel' : 'reels'}).`] : []),
    `${tocan.length === FORMULAS.length ? 'Hoy puede ser cualquiera de los seis tipos de gancho' : `Gancho de hoy: ${tocan.map((f) => dichas[f]).join(' o ')}`}, porque ${motivo}.`].join('\n'));
} else console.log(`Hoy toca: ${tocan.join(', ')} (${motivo}). Reels medidos: ${medidos.length}.`);
