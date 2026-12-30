// ElevenLabs simulado: comprueba lo que se le pide, los tiempos y qué pasa cuando falla. No usa clave ni créditos.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { textoDe, tiemposDe } from './elevenlabs.mjs';

const alinea = (t) => ({ characters: [...t], character_start_times_seconds: [...t].map((_, i) => i / 10), character_end_times_seconds: [...t].map((_, i) => (i + 1) / 10) });
let srv, url, pedidos = [], respuestas = [];
before(async () => {
  srv = createServer((q, r) => {
    let b = ''; q.on('data', (x) => (b += x)).on('end', () => {
      const d = JSON.parse(b); pedidos.push({ url: q.url, clave: q.headers['xi-api-key'], ...d });
      const cod = respuestas.shift() ?? 200; r.writeHead(cod, { 'content-type': 'application/json' });
      r.end(cod === 200 ? JSON.stringify({ audio_base64: Buffer.alloc(4800).toString('base64'), alignment: alinea(d.text) }) : '{"detail":"no"}');
    });
  });
  await new Promise((s) => srv.listen(0, '127.0.0.1', s)); url = `http://127.0.0.1:${srv.address().port}`;
});
after(() => srv.close());

const estudio = () => {
  const d = mkdtempSync(path.join(tmpdir(), 'eleven-')); mkdirSync(`${d}/dia`); cpSync(import.meta.dirname, `${d}/scripts`, { recursive: true });
  writeFileSync(`${d}/dia/guion.json`, JSON.stringify({ escenas: [{ id: 'gancho', voz: '{sorpresa} ¡Hola [Friend|frend]! {sigue} Adiós.' }] })); pedidos = []; respuestas = []; return d;
};
const corre = (d, clave = 'prueba') => new Promise((s) => {
  const p = spawn(process.execPath, ['scripts/elevenlabs.mjs', 'voz-1'], { cwd: d, windowsHide: true, env: { ...process.env, ELEVENLABS_API_KEY: clave, ELEVENLABS_URL: url, PAUSA_MS: '1' } });
  let t = ''; p.stdout.on('data', (x) => (t += x)); p.on('close', (cod) => s({ cod, t }));
});

test('quita las marcas, usa la pronunciación y sabe dónde cae cada palabra', () => {
  const x = textoDe('{explica} ¡Hola [Stephen King|stíven king]! {sigue} ¿Qué tal');
  assert.equal(x.texto, '¡Hola stíven king! ¿Qué tal.');
  assert.deepEqual(x.rangos.map(([a, b]) => [...x.texto].slice(a, b).join('')).slice(1), ['stíven king', '¿Qué', 'tal']);
});
test('los tiempos por letra se vuelven tiempos por palabra', () => {
  const x = textoDe('Hola mundo.');
  assert.deepEqual(tiemposDe(x, alinea(x.texto)).palabras, [[0, 0.4], [0.5, 1]]);
  assert.throws(() => tiemposDe(x, alinea('otra cosa')));
});
test('graba, y no paga dos veces por el mismo guion', async () => {
  const d = estudio(), r = await corre(d); assert.equal(r.cod, 0, r.t);
  assert.equal(pedidos[0].url, '/v1/text-to-speech/voz-1/with-timestamps?output_format=pcm_24000'); assert.equal(pedidos[0].clave, 'prueba'); assert.equal(pedidos[0].text, '¡Hola frend! Adiós.');
  assert.equal(readFileSync(`${d}/dia/voz-elevenlabs/gancho.wav`).length, 4844);
  await corre(d); assert.equal(pedidos.length, 1); rmSync(d, { recursive: true });
});
test('reintenta si está saturado', async () => { const d = estudio(); respuestas = [429, 503]; assert.equal((await corre(d)).cod, 0); assert.equal(pedidos.length, 3); rmSync(d, { recursive: true }); });
test('con la clave mala no insiste ni deja nada a medias', async () => {
  const d = estudio(); respuestas = [401]; const r = await corre(d);
  assert.equal(r.cod, 1); assert.equal(pedidos.length, 1); assert.match(r.t, /401/); assert.ok(!existsSync(`${d}/dia/voz-elevenlabs`)); rmSync(d, { recursive: true });
});
