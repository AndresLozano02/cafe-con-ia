// ¿El video de hoy se quedó a medias? Lo pregunta la VM cada 2 minutos y sale con 0 solo si hay que retomarlo:
// el agente lo empezó hoy, no terminó, nadie lo está haciendo desde hace 3 minutos y el dueño no lo frenó. Máximo 3 veces al día.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { enProceso, frenado, hoy } from './comun.mjs';

process.chdir(path.resolve(import.meta.dirname, '..'));
const lee = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return undefined; } };
const F = 'dia/a-medias.json', HOY = hoy(), ESPERA = Number(process.env.ESPERA_SEG ?? 180) * 1000;
const e = lee('dia/estado.json'), antes = lee(F), m = antes?.fecha === HOY ? antes : { fecha: HOY, veces: 0 };
const anota = (x) => writeFileSync(F, JSON.stringify({ ...m, ...x }));
const cortado = e?.fecha === HOY && !['listo', 'error'].includes(e.fase) && !enProceso(e, HOY) && !frenado();

if (!cortado) { if (m.desde) anota({ desde: undefined }); process.exit(1); }
if (!m.desde) { anota({ desde: Date.now() }); process.exit(1); } // primera vez que se ve: se le da tiempo al agente de seguirlo él
if (Date.now() - m.desde < ESPERA || m.veces >= 3) process.exit(1);
anota({ desde: undefined, veces: m.veces + 1 });
console.log(`el video se quedó a medias en "${e.fase}"; lo retomo (${m.veces + 1} de 3)`);
