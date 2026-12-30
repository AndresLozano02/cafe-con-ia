// Cambia qué tan rápido se habla en los siguientes videos. Un paso mueve solo la voz; los silencios no cambian, para que siga sonando de corrido.
// Uso: node scripts/velocidad.mjs                 dice cómo está
//      node scripts/velocidad.mjs mas-lento       (o mas-rapido, o normal)
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

process.chdir(path.resolve(import.meta.dirname, '..'));
const ARCHIVO = 'src/ritmo.json', r = JSON.parse(readFileSync(ARCHIVO, 'utf8')), que = process.argv[2];
const NORMAL = 0.88, PASO = 0.04, MIN = 0.8, MAX = 1.04, lado = { 'mas-lento': -1, 'mas-rapido': 1 }[que];
if (!que) { console.log(`La voz va a ${r.voz} (lo normal es ${NORMAL}; menos es más lento).`); process.exit(0); }
if (!lado && que !== 'normal') { console.log('No entendí. Va una de estas: mas-lento, mas-rapido, normal.'); process.exit(1); }
const voz = lado ? Math.round(Math.min(MAX, Math.max(MIN, r.voz + PASO * lado)) * 100) / 100 : NORMAL;
if (voz === r.voz) { console.log(lado ? `Ya está en lo más ${lado < 0 ? 'lento' : 'rápido'} que suena natural (${voz}). ${lado < 0 ? 'Para que se entienda mejor, ahora toca contar menos cosas: anótalo en guia/PREFERENCIAS.md.' : ''}`.trim() : 'Ya estaba en lo normal.'); process.exit(0); }
writeFileSync(ARCHIVO, JSON.stringify({ ...r, voz }, null, 1) + '\n');
console.log(`Listo: la voz pasa de ${r.voz} a ${voz}. Se nota desde el siguiente video.`);
