// Tira de miniaturas de un mp4 ya renderizado. Uso: node scripts/tira.mjs <video> <salida.jpg> <cada N cuadros> [desde] [hasta] [ancho]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { RenderInternals } from '@remotion/renderer';
const [video, salida, cada = '30', desde = '0', hasta = '99999', ancho = '200'] = process.argv.slice(2);
const dir = mkdtempSync(path.join(tmpdir(), 'tira-'));
const bin = RenderInternals.getExecutablePath({ type: 'ffmpeg', indent: false, logLevel: 'error', binariesDirectory: null });
const ini = Number(desde) / 30, fin = Math.min(Number(hasta), 99999) / 30, alto = Math.round((Number(ancho) * 16) / 9 / 2) * 2;
execFileSync(bin, ['-v', 'error', '-ss', String(ini), '-to', String(fin), '-i', video, '-r', `30/${cada}`, '-s', `${ancho}x${alto}`, '-q:v', '3', path.join(dir, 'c%05d.jpg')], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, LD_LIBRARY_PATH: path.dirname(bin) } });
const f = readdirSync(dir).sort();
const { height: h } = await sharp(path.join(dir, f[0])).metadata(), w = Number(ancho), col = Math.min(f.length, Math.floor(2000 / (w + 4)));
const capas = f.flatMap((n, i) => { const left = (i % col) * (w + 4), top = Math.floor(i / col) * (h + 4); return [{ input: path.join(dir, n), left, top }, { input: Buffer.from(`<svg width="56" height="20"><rect width="56" height="20" fill="black" opacity="0.65"/><text x="4" y="15" font-size="14" fill="white" font-family="sans-serif">${Number(desde) + i * Number(cada)}</text></svg>`), left, top }]; });
await sharp({ create: { width: col * (w + 4), height: Math.ceil(f.length / col) * (h + 4), channels: 3, background: '#222' } }).composite(capas).jpeg({ quality: 86 }).toFile(salida);
rmSync(dir, { recursive: true, force: true });
console.log(`${f.length} miniaturas en ${salida}`);
