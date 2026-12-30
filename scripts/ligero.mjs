// Copia para verlo en el chat: mismo tamaño que el original, pero pesa menos y abre rápido en el celular.  Uso: node scripts/ligero.mjs <video.mp4> <salida.mp4>
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import path from 'node:path';
import { RenderInternals } from '@remotion/renderer';

const [ent, sal] = process.argv.slice(2);
const bin = RenderInternals.getExecutablePath({ type: 'ffmpeg', indent: false, logLevel: 'error', binariesDirectory: null });
execFileSync(bin, ['-y', '-v', 'error', '-i', ent, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', sal], { env: { ...process.env, LD_LIBRARY_PATH: path.dirname(bin) } });
console.log(`${sal} ${(statSync(sal).size / 1048576).toFixed(1)} MB`);
