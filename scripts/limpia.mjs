// Borra lo que Remotion deja en la carpeta temporal: unos 60 MB por cada dibujo, y nadie más lo limpia. Sin esto se llenaría el disco de la VM en unas semanas.
// Uso: node scripts/limpia.mjs [horas]   Solo toca lo de este usuario que tenga más de esas horas (6 si no se dice). En Windows no borra nada.
import { lstatSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const RESTOS = /^(remotion-webpack-bundle-|remotion-v\d|react-motion-render|puppeteer_dev_chrome_profile-|revisar-|tira-)/;
const horas = Number(process.argv[2] ?? 6), yo = process.getuid?.();
let n = 0;
if (yo !== undefined && horas >= 0) for (const d of readdirSync(tmpdir())) {
  if (!RESTOS.test(d)) continue;
  const f = path.join(tmpdir(), d);
  try { const s = lstatSync(f); if (s.uid === yo && Date.now() - s.mtimeMs > horas * 36e5) { rmSync(f, { recursive: true, force: true }); n++; } } catch { /* ya no estaba */ }
}
console.log(n ? `Temporales: borré ${n} carpetas viejas.` : 'Temporales: nada que borrar.');
