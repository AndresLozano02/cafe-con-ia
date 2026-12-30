// Lista lo que existe en la plantilla leyendo el código: así el guion nunca pide algo que no está.
import { readFileSync } from 'node:fs';
const lee = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const bloque = (txt, ini) => { const a = txt.indexOf(ini); if (a < 0) throw new Error(`No encontré ${ini}`); let i = txt.indexOf('{', txt.indexOf('=', a + ini.length)), n = 0, b = i; for (; b < txt.length; b++) { if (txt[b] === '{') n++; if (txt[b] === '}' && --n === 0) break; } return txt.slice(i + 1, b); };
/** Claves del primer nivel de un objeto literal. */
const claves = (cuerpo) => { const r = []; let n = 0, tok = ''; const limpio = cuerpo.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\]|\\.)*'/g, (s) => (s.length < 2 ? s : `'${'x'.repeat(s.length - 2)}'`)); for (const c of limpio) { if ('{[('.includes(c)) n++; if ('}])'.includes(c)) n--; if (n === 0 && c === ':') { const m = tok.match(/([\w$]+)\s*$/); if (m) r.push(m[1]); tok = ''; } else if (n === 0 && c === ',') tok = ''; else if (n === 0) tok += c; } return r; };
const robot = lee('tres/Robot.tsx');
const lista = (nombre) => [...robot.slice(robot.indexOf(`const ${nombre} =`)).match(/\[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
export const MUNDOS = claves(bloque(lee('tema.ts'), 'export const AMBIENTES'));
export const GESTOS = claves(bloque(lee('movimiento.ts'), 'export const GESTOS'));
export const OBJETOS = [...claves(bloque(lee('tres/Utileria.tsx'), 'export const UTILERIA')), ...claves(bloque(lee('tres/Extra.tsx'), 'export const EXTRA'))];
export const ACCESORIOS = [...lista('EN_CABEZA'), ...lista('ACCESORIOS')];
export const EN_CABEZA = lista('EN_CABEZA');
/** Fórmulas de gancho de guia/RETENCION.md, en ese orden. */
export const FORMULAS = ['numero', 'contraste', 'error', 'resultado', 'promesa', 'pregunta'];
export const SENALES = ['sigue', 'pausa', 'acerca', 'aleja', 'objeto', 'accion', 'confeti', 'corazones', 'estrellas', 'golpe'];
if (process.argv[1]?.endsWith('piezas.mjs')) console.log(JSON.stringify({ MUNDOS, OBJETOS, GESTOS, ACCESORIOS, SENALES }, null, 1));
