// Efectos de sonido sintetizados (sin descargas ni derechos de autor) -> public/sfx/*.wav. Se corre una sola vez.
import { mkdirSync, writeFileSync } from 'node:fs';

const SR = 44100, PI2 = Math.PI * 2;
mkdirSync('public/sfx', { recursive: true });
let sem = 7;
const ruido = () => ((sem = (sem * 16807) % 2147483647) / 2147483647) * 2 - 1;
const guarda = (nombre, x, pico = 0.8) => {
  const m = x.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-6), b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round((x[i] / m) * pico * 32767), 44 + i * 2);
  writeFileSync(`public/sfx/${nombre}.wav`, b);
};
const nuevo = (seg, f) => { const x = new Float32Array(Math.floor(seg * SR)); for (let i = 0; i < x.length; i++) x[i] = f(i / SR, i / x.length); return x; };
/** Tono que recorre de f0 a f1 con envolvente exponencial. */
const tono = (seg, f0, f1, cae = 6, arm = 0) => { let p = 0; return nuevo(seg, (_t, u) => { p += (PI2 * f0 * (f1 / f0) ** u) / SR; return (Math.sin(p) + arm * Math.sin(2 * p)) * Math.exp(-u * cae) * Math.min(1, u * 60); }); };
/** Ruido por un pasabanda que se mueve. */
const soplo = (seg, f0, f1, env, q = 0.6) => { let lp = 0, bp = 0; return nuevo(seg, (t, u) => { const a = 2 * Math.sin((Math.PI * Math.min(9000, f0 + (f1 - f0) * u)) / SR), x = ruido(); lp += a * bp; const hp = x - lp - q * bp; bp += a * hp; return bp * env(u, t); }); };
const suma = (seg, ...capas) => { const x = new Float32Array(Math.floor(seg * SR)); for (const [c, en = 0, v = 1] of capas) { const o = Math.floor(en * SR); for (let i = 0; i < c.length && o + i < x.length; i++) x[o + i] += c[i] * v; } return x; };
const campana = (u) => Math.sin(Math.PI * u) ** 2;

guarda('whoosh', soplo(0.5, 300, 5200, campana));
guarda('whoosh2', soplo(0.36, 4800, 500, campana));
guarda('pop', tono(0.13, 420, 980, 5));
guarda('pop2', suma(0.3, [tono(0.16, 260, 760, 4, 0.2)], [soplo(0.2, 900, 3000, (u) => (1 - u) ** 3), 0.02, 0.5]));
guarda('golpe', suma(0.55, [tono(0.5, 150, 40, 6)], [soplo(0.08, 2200, 700, (u) => (1 - u) ** 2), 0, 0.7]));
guarda('golpecito', suma(0.2, [tono(0.12, 330, 170, 7)], [soplo(0.05, 3500, 1500, (u) => (1 - u) ** 2), 0, 0.9]));
guarda('salto', tono(0.32, 230, 720, 2.6, 0.15));
// Resorte de caricatura
{ let p = 0; guarda('boing', nuevo(0.62, (t, u) => { p += (PI2 * (190 + 170 * u + 70 * Math.sin(PI2 * 17 * t) * (1 - u))) / SR; return (Math.sin(p) + 0.4 * Math.sin(2 * p) + 0.18 * Math.sin(3 * p)) * Math.exp(-u * 3.4) * Math.min(1, t * 220); })); }
guarda('brillo', suma(1.3, ...[1318.5, 1760, 2093, 2637, 3520].map((f, k) => [tono(1.0, f, f, 5), k * 0.055, 0.6 - k * 0.07])));
guarda('triste', suma(0.95, [tono(0.4, 392, 370, 2, 0.35)], [tono(0.55, 311, 262, 2.4, 0.35), 0.32]));
// Voces de robot: tres saludos cortos
const bip = (...n) => suma(0.1 * n.length + 0.15, ...n.map(([a, b], i) => [tono(0.12, a, b, 2.4, 0.3), i * 0.095]));
guarda('bip1', bip([880, 1174], [1318, 1568])); guarda('bip2', bip([988, 880], [988, 1318])); guarda('bip3', bip([740, 622], [554, 880]));
// Contador que acelera hacia el número final
guarda('cuenta', suma(1.05, ...Array.from({ length: 22 }, (_, i) => [tono(0.035, 1500 + i * 45, 1300 + i * 45, 5), (i / 22) ** 0.8 * 0.95, 0.5 + i * 0.02])));
guarda('confeti', suma(0.9, [tono(0.16, 170, 60, 5)], [soplo(0.5, 5200, 1800, (u) => (1 - u) ** 3), 0, 0.8], ...Array.from({ length: 14 }, (_, i) => [soplo(0.03, 6000, 4000, (u) => 1 - u), 0.08 + i * 0.045, 0.32])));
guarda('moneda', suma(0.9, [tono(0.09, 1976, 1976, 2)], [tono(0.6, 2637, 2637, 5), 0.08], [tono(0.4, 3136, 3136, 6), 0.3, 0.5], [tono(0.4, 2637, 2637, 6), 0.42, 0.4]));
guarda('candado', suma(0.35, [soplo(0.035, 5000, 3000, (u) => 1 - u)], [tono(0.1, 700, 420, 7), 0.02, 0.8], [soplo(0.05, 2600, 1300, (u) => (1 - u) ** 2), 0.11, 1.1], [tono(0.16, 260, 130, 6), 0.11]));
guarda('puerta', suma(0.8, [soplo(0.42, 700, 1900, (u) => campana(u) * (0.7 + 0.3 * Math.sin(u * 160))), 0, 0.7], [tono(0.3, 125, 48, 6), 0.4, 1.3], [soplo(0.09, 1700, 500, (u) => (1 - u) ** 2), 0.4]));
guarda('cohete', soplo(2.2, 160, 1500, (u) => Math.min(1, u * 9) * (1 - u) ** 0.8, 0.9));
// Ola de café: agua que sube con burbujas
guarda('ola', suma(1.0, [soplo(0.85, 380, 2600, (u) => campana(u ** 0.75))], [soplo(0.7, 1800, 420, campana), 0.12, 0.6], ...Array.from({ length: 11 }, (_, i) => { const f = 320 + ((i * 137) % 420); return [tono(0.07, f, f * 1.9, 3), 0.18 + i * 0.052, 0.2]; })));
console.log('Efectos listos en public/sfx');
