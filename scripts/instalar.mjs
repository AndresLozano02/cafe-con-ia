// Prepara el estudio la primera vez: descarga la voz local (Kokoro, 311 MB), crea los efectos y graba el guion de ejemplo.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

process.chdir(path.resolve(import.meta.dirname, '..'));
const HF = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped/resolve/main';
const ARCHIVOS = [
  ['onnx/model.onnx', 'modelo/model.onnx', '651ea8291843a92276a4a003581a215cb07d15e47dde6fcfb1b768f9a1682054'],
  ['voices/em_alex.bin', 'modelo/voices/em_alex.bin', '27809e9eafdcbcfff90a3016c697568676531de2a2c39cee29c96c7bd6b83e95'],
  ['tokenizer.json', 'modelo/tokenizer.json'],
];
const huella = async (f) => { const h = createHash('sha256'); await pipeline(createReadStream(f), h); return h.digest('hex'); };
mkdirSync('modelo/voices', { recursive: true }); mkdirSync('dia', { recursive: true });
for (const [de, a, sha] of ARCHIVOS) {
  if (existsSync(a)) continue;
  console.log(`Descargando ${a}`);
  const r = await fetch(`${HF}/${de}`); if (!r.ok) throw new Error(`${de}: HTTP ${r.status}`);
  await pipeline(Readable.fromWeb(r.body), createWriteStream(`${a}.tmp`));
  if (sha && await huella(`${a}.tmp`) !== sha) throw new Error(`${a}: la huella no coincide`);
  renameSync(`${a}.tmp`, a);
}
execFileSync(process.execPath, ['scripts/sfx.mjs'], { stdio: 'inherit' });
if (!existsSync('dia/guion.json')) copyFileSync('guia/ejemplo.json', 'dia/guion.json');
if (!existsSync('src/dia/voz.json')) execFileSync(process.execPath, ['scripts/voz.mjs'], { stdio: 'inherit' }); // el código del video importa estos datos: sin ellos no compila
console.log('Listo. Sigue: npm run musica -- 60 y npm run render');
