// Música original para cada día: batería con swing, bajo, piano eléctrico y marimba. El pulso sale de src/ritmo.json (18 cuadros = 100 por minuto): los cortes del video caen en el tiempo.
// Uso: node scripts/musica.mjs <segundos> [semilla=AAAA-MM-DD]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const SEG = Number(process.argv[2] ?? 50), SEMILLA = process.argv[3] ?? new Date().toISOString().slice(0, 10);
const SR = 44100, PI2 = Math.PI * 2, PULSO = JSON.parse(readFileSync('src/ritmo.json', 'utf8')).pulso / 30, N = Math.ceil((SEG + 0.2) * SR);
const L = new Float32Array(N), R = new Float32Array(N);
let h = [...SEMILLA].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const az = () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296);
const elige = (a) => a[Math.floor(az() * a.length)];
let rn = 99; const ruido = () => ((rn = (rn * 16807) % 2147483647) / 2147483647) * 2 - 1;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const pon = (t, dur, vol, pan, f) => { const o = Math.floor(t * SR), n = Math.floor(dur * SR), l = vol * Math.min(1, 1 - pan), r = vol * Math.min(1, 1 + pan); for (let i = 0; i < n && o + i < N; i++) { if (o + i < 0) continue; const v = f(i / SR, i / n); L[o + i] += v * l; R[o + i] += v * r; } };

// ---------- Instrumentos ----------
const bombo = (t, v = 1) => { let p = 0; pon(t, 0.32, 0.62 * v, 0, (s, u) => { p += (PI2 * (46 + 110 * Math.exp(-s * 42))) / SR; return Math.sin(p) * Math.exp(-s * 9) * (1 - u) + ruido() * 0.12 * Math.exp(-s * 300); }); };
const palmada = (t, v = 1) => { let a = 0, b = 0; pon(t, 0.2, 0.42 * v, 0.06, (s) => { const x = ruido(); a += 0.42 * (x - a); b += 0.09 * (a - b); const g = s < 0.012 ? 0.7 : s < 0.022 ? 0.35 : 1; return (a - b) * g * Math.exp(-Math.max(0, s - 0.022) * 21); }); };
const platillo = (t, v = 1, ab = 46) => { let a = 0; pon(t, 0.12, 0.13 * v, 0.28, (s) => { const x = ruido(); a += 0.55 * (x - a); return (x - a) * Math.exp(-s * ab); }); };
const bajo = (t, m, dur, v = 1) => { const f = hz(m); let p = 0, lp = 0; pon(t, dur, 0.36 * v, 0, (s, u) => { p += f / SR; const x = 2 * Math.abs(2 * (p % 1) - 1) - 1; lp += (0.05 + 0.22 * Math.exp(-s * 13)) * (x * 1.25 - lp); return Math.tanh(lp * 1.5) * Math.min(1, s * 180) * (1 - u) ** 0.35 * Math.exp(-s * 1.4); }); };
const piano = (t, m, dur, v, pan) => { const f = hz(m); pon(t, dur, 0.074 * v, pan, (s, u) => (Math.sin(PI2 * f * s + 1.7 * Math.exp(-s * 5) * Math.sin(PI2 * f * 2 * s)) + 0.2 * Math.sin(PI2 * f * 14 * s) * Math.exp(-s * 34)) * Math.exp(-s * 2.1) * Math.min(1, s * 260) * Math.min(1, (1 - u) * 9) * (1 + 0.16 * Math.sin(PI2 * 5 * s))); };
const marimba = (t, m, v = 1, pan = -0.2) => { const f = hz(m); pon(t, 0.5, 0.16 * v, pan, (s) => (Math.sin(PI2 * f * s) + 0.34 * Math.sin(PI2 * f * 3.93 * s) * Math.exp(-s * 26) + 0.12 * Math.sin(PI2 * f * 9.2 * s) * Math.exp(-s * 60)) * Math.exp(-s * 8.5) * Math.min(1, s * 420)); };

// ---------- Composición: cambia de tono, acordes y melodía según la fecha ----------
const TONO = elige([57, 58, 60, 62, 63, 55]);
const VUELTA = elige([ // [bajo, acorde] en semitonos respecto al tono
  [[0, [0, 4, 7, 11, 14]], [9, [9, 12, 16, 19]], [2, [2, 5, 9, 12, 16]], [7, [7, 11, 14, 17]]],
  [[0, [0, 4, 7, 11]], [5, [5, 9, 12, 16]], [9, [9, 12, 16, 19]], [7, [7, 12, 14, 17]]],
  [[5, [5, 9, 12, 16]], [4, [4, 7, 11, 14]], [2, [2, 5, 9, 12]], [0, [0, 4, 7, 11, 14]]],
  [[2, [2, 5, 9, 12, 16]], [7, [7, 11, 14, 17]], [0, [0, 4, 7, 11]], [9, [9, 13, 16, 19]]],
]);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
const frase = () => { let g = 3 + Math.floor(az() * 3); return Array.from({ length: 16 }, (_, i) => { if (az() > (i % 4 === 0 ? 0.82 : i % 2 ? 0.3 : 0.55)) return null; g = Math.max(0, Math.min(7, g + Math.floor(az() * 5) - 2)); return PENTA[g]; }); };
const A = frase(), B = frase(), SWING = 0.035, CORCHEA = PULSO / 2, SEMI = PULSO / 4;
const RITMO_BAJO = elige([[0, 1.5, 2.5, 3], [0, 0.75, 2, 3.5], [0, 1.5, 2, 3.25]]);
const RITMO_PIANO = elige([[0.5, 2.5], [0, 1.5, 3], [0.5, 1.5, 2.5, 3.5]]);
const compases = Math.ceil(SEG / (PULSO * 4)) + 1;
for (let c = 0; c < compases; c++) {
  const t0 = c * PULSO * 4, [b, ac] = VUELTA[c % 4], fin = c >= compases - 2, relleno = c % 4 === 3, quieto = c % 8 === 5;
  for (let q = 0; q < 4; q++) {
    const t = t0 + q * PULSO;
    if (!quieto || q < 2) bombo(t, q % 2 ? 0.75 : 1);
    if (q % 2) palmada(t);
    for (let e = 0; e < 2; e++) platillo(t + e * CORCHEA + (e ? SWING : 0), e ? 1 : 0.6, e && q === 3 ? 14 : 46);
    if (relleno && q === 3) [1, 2, 3].forEach((k) => palmada(t + k * SEMI, 0.4 + k * 0.15));
  }
  RITMO_BAJO.forEach((p, i) => bajo(t0 + p * PULSO, TONO - 24 + b + (i === 2 ? 7 : i === 3 ? 12 : 0) - (b > 6 ? 12 : 0), PULSO * 0.72, i ? 0.85 : 1));
  RITMO_PIANO.forEach((p) => ac.forEach((n, i) => piano(t0 + p * PULSO + i * 0.006, TONO + n - (n > 13 ? 12 : 0), PULSO * 1.5, 1, (i - 1.5) * 0.22)));
  if (c > 0 && !fin) (c % 4 < 2 ? A : B).forEach((n, i) => { if (n !== null) marimba(t0 + i * SEMI + (i % 2 ? SWING * 0.6 : 0), TONO + 12 + n, 0.85 + 0.3 * az(), i % 2 ? 0.26 : -0.26); });
}
// Mezcla: la música respira con el bombo, eco corto y límite suave
const ECO = Math.floor(PULSO * 0.75 * SR);
for (let i = ECO; i < N; i++) { L[i] += R[i - ECO] * 0.13; R[i] += L[i - ECO] * 0.13; }
const b = Buffer.alloc(44 + N * 4);
b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const u = ((i / SR) % PULSO) / PULSO, g = 0.72 + 0.28 * Math.min(1, u * 3.2); b.writeInt16LE(Math.round(Math.tanh(L[i] * g * 1.25) * 30000), 44 + i * 4); b.writeInt16LE(Math.round(Math.tanh(R[i] * g * 1.25) * 30000), 46 + i * 4); }
mkdirSync('public/dia', { recursive: true });
writeFileSync('public/dia/musica.wav', b);
console.log(`Música: ${SEG.toFixed(1)}s, semilla ${SEMILLA}`);
