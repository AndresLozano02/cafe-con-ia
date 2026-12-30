// Matemática del movimiento y poses del robot. Todo es función pura del tiempo (segundos), así cada cuadro es reproducible.
import ritmo from './ritmo.json';

export const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mezcla = (a: number, b: number, s: number) => a + (b - a) * s;
export const suave = (t: number, a: number, b: number) => { const x = lim((t - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Resorte 0→1 con rebote (z = amortiguación). */
export const res = (t: number, w = 14, z = 0.6) => {
  if (t <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
};
/** Lomita entre a y b: 0 → 1 → 0. */
export const loma = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)));
export const PULSO_S = ritmo.pulso / 30;

export interface Senal { que: string; en: number }

export const P0 = {
  x: 0, y: 0, z: 0, giro: 0, lad: 0, ade: 0, est: 1, // cuerpo
  cx: 0, cy: 0, cz: 0, ch: 0, // cabeza
  Ix: -1.3, Iy: 0.78, Iz: 0.2, Ipx: -0.7, Ipy: -0.1, Ipz: -0.7, // mano izquierda (del espectador) y hacia dónde apunta el codo
  Dx: 1.3, Dy: 0.78, Dz: 0.2, Dpx: 0.7, Dpy: -0.1, Dpz: -0.7,
  pIy: 0, pIz: 0, pDy: 0, pDz: 0, // pies
  mx: 0, my: 0, ce: 0, ca: 0, son: 0.75, // mirada, cejas (altura, enojo) y sonrisa
  toma: 0, dedoI: 0, dedoD: 0, // taza a la boca / dedo índice extendido de cada mano
};
export type Pose = typeof P0;
type Parcial = Partial<Pose>;

/** Ambas manos en espejo. */
const manos = (x: number, y: number, z: number, px = 0.7, py = -0.4, pz = -0.3): Parcial => ({
  Ix: -x, Iy: y, Iz: z, Ipx: -px, Ipy: py, Ipz: pz, Dx: x, Dy: y, Dz: z, Dpx: px, Dpy: py, Dpz: pz,
});
const der = (x: number, y: number, z: number, px = 0.8, py = -0.5, pz = -0.2): Parcial => ({ Dx: x, Dy: y, Dz: z, Dpx: px, Dpy: py, Dpz: pz });
const izq = (x: number, y: number, z: number, px = -0.8, py = -0.5, pz = -0.2): Parcial => ({ Ix: x, Iy: y, Iz: z, Ipx: px, Ipy: py, Ipz: pz });
const s = Math.sin, c = Math.cos, abs = Math.abs;

/** Gestos disponibles. t = segundos desde que empezó el gesto, T = segundos de la escena (para ir al ritmo). */
export const GESTOS: Record<string, { ojos: string; f: (t: number, T: number) => Parcial }> = {
  quieto: { ojos: 'normal', f: () => ({}) },
  explica: { ojos: 'normal', f: (t) => {
    const a = s(t * 3.1), b = s(t * 3.1 + 1.5);
    return { ...izq(-1.02 - 0.12 * a, 1.42 + 0.2 * b, 0.95), ...der(1.02 + 0.12 * b, 1.42 + 0.2 * a, 0.95), cz: 0.05 * s(t * 1.7), cy: 0.12 * s(t * 1.1), lad: 0.02 * s(t * 1.5) };
  } },
  saluda: { ojos: 'feliz', f: (t) => ({ ...der(1.72 + 0.26 * s(t * 11), 2.72, 0.35), ...izq(-1.35, 1.0, 0.45), cz: -0.12, lad: -0.05, y: 0.07 * abs(s(t * 5.5)) }) },
  senala: { ojos: 'normal', f: (t) => ({ ...der(2.16, 1.98 + 0.04 * s(t * 5), 0.4), ...izq(-0.95, 1.2, 0.75), giro: 0.24, cy: 0.42, cz: 0.05, mx: 0.9, dedoD: 1, lad: -0.03 }) },
  senala_izq: { ojos: 'normal', f: (t) => ({ ...izq(-2.16, 1.98 + 0.04 * s(t * 5), 0.4), ...der(0.95, 1.2, 0.75), giro: -0.24, cy: -0.42, cz: -0.05, mx: -0.9, dedoI: 1, lad: 0.03 }) },
  arriba: { ojos: 'normal', f: (t) => ({ ...der(1.42, 2.95 + 0.05 * s(t * 6), 0.35), ...izq(-1.2, 1.1, 0.5), cx: -0.2, my: -0.8, mx: 0.2, dedoD: 1, est: 1.02 }) },
  a_ti: { ojos: 'normal', f: (t) => ({ ...der(0.5, 1.72 + 0.04 * s(t * 7), 1.32), ...izq(-1.05, 1.05, 0.6), dedoD: 1, ade: 0.07, cz: 0.08, son: 1 }) },
  abajo: { ojos: 'feliz', f: (t) => { const k = 0.14 * abs(s(t * 6)); return { ...der(0.72, 0.72 - k, 1.02), ...izq(-0.72, 0.72 - k, 1.02), dedoI: 1, dedoD: 1, cx: 0.16, y: 0.05 * abs(s(t * 6)) }; } },
  celebra: { ojos: 'feliz', f: (t) => {
    const h = abs(s(t * 6.2));
    return { ...manos(1.66, 2.72 + 0.12 * s(t * 12.4), 0.25, 0.9, -0.6, 0), y: 0.5 * h, est: 0.95 + 0.1 * h, cz: 0.1 * s(t * 6.2), pIy: 0.1 * h, pDy: 0.1 * h, son: 1 };
  } },
  sorpresa: { ojos: 'sorpresa', f: (t) => {
    const j = loma(t, 0.02, 0.42);
    return { ...manos(0.98 + 0.03 * s(t * 26), 2.34, 0.84, 1, -0.5, 0), y: 0.62 * j, est: 1 + 0.1 * j - 0.1 * loma(t, 0.4, 0.62), ade: -0.07, cx: -0.08, ce: 1, son: -0.2, pIy: 0.12 * j, pDy: 0.12 * j };
  } },
  piensa: { ojos: 'normal', f: (t) => ({ ...der(0.42, 2.06 + 0.03 * s(t * 5), 0.98, 0.7, -0.9, 0.1), ...izq(-0.1, 1.3, 0.9, -0.9, -0.5, -0.1), cz: 0.15, cx: -0.08, cy: -0.16, mx: -0.7, my: -0.8, ce: 0.5, ca: 0.25, son: 0 }) },
  nose: { ojos: 'normal', f: (t) => ({ ...manos(1.78, 1.72 + 0.05 * s(t * 4), 0.55, 0.3, -1, -0.2), cz: 0.2, ch: -0.06, ce: 0.9, son: -0.1, lad: 0.04 }) },
  rie: { ojos: 'feliz', f: (t) => { const k = s(t * 24); return { ...der(0.42, 1.22, 0.92, 0.9, -0.2, 0), ...izq(-1.35, 1.5, 0.75), ade: -0.12, cx: -0.18 + 0.05 * k, y: 0.035 * abs(k), est: 1 + 0.012 * k, son: 1 }; } },
  triste: { ojos: 'triste', f: (t) => ({ ...manos(1.06, 0.62, 0.35, 0.5, -0.1, -0.8), ade: 0.1, cx: 0.26, cz: 0.05 * s(t * 1.4), est: 0.965, ch: -0.06, ce: 0.3, ca: -0.8, son: -0.9, my: 0.5 }) },
  cafe: { ojos: 'feliz', f: (t) => { const k = suave(t, 0.1, 0.55) * (1 - suave(t, 1.7, 2.1)); return { ...der(mezcla(1.15, 0.42, k), mezcla(1.5, 2.16, k), mezcla(0.9, 1.16, k), 0.9, -0.7, 0), ...izq(-1.1, 1.0, 0.5), cx: -0.16 * suave(t, 0.45, 0.8) * k, toma: k, son: 1, ce: 0.4 }; } },
  baila: { ojos: 'feliz', f: (_t, T) => {
    const f = (T / PULSO_S) * Math.PI, k = s(f), h = abs(c(f));
    return { x: 0.2 * k, lad: -0.11 * k, giro: 0.3 * k, y: 0.13 * h, est: 0.97 + 0.05 * h, ...izq(-1.5, 1.85 - 0.75 * k, 0.5), ...der(1.5, 1.85 + 0.75 * k, 0.5), cz: 0.16 * k, pIy: 0.22 * lim(k), pDy: 0.22 * lim(-k), son: 1 };
  } },
  palma: { ojos: 'cerrados', f: (t) => ({ ...der(0.3, 3.02, 1.02, 0.9, -0.6, 0.3), ...izq(-1.1, 0.8, 0.35), cx: 0.16 + 0.02 * s(t * 3), cy: 0.06, cz: 0.09, son: -0.5, ca: 0.3 }) },
  grita: { ojos: 'feliz', f: (t) => ({ ...manos(0.72, 2.16, 1.06, 0.9, -0.6, 0), ade: 0.1, cx: -0.1, est: 1.03 + 0.02 * s(t * 16), son: 0.6 }) },
  corazon: { ojos: 'corazon', f: (t) => ({ ...manos(0.24, 1.52 + 0.05 * s(t * 6), 1.12, 0.9, -0.5, 0), cz: 0.12 * s(t * 2.6), lad: 0.04 * s(t * 2.6), son: 1 }) },
  fuerza: { ojos: 'enojo', f: (t) => { const k = 0.08 * abs(s(t * 6)); return { ...manos(1.42 - k, 2.38 + k, 0.2, 1, -1, 0), est: 1.02, ca: 0.9, son: 0.9, cz: 0.05 * s(t * 3) }; } },
  corre: { ojos: 'enojo', f: (t) => { const k = s(t * 15), q = c(t * 15); return { ...der(1.12, 1.2 + 0.25 * k, 0.55 * k + 0.2), ...izq(-1.12, 1.2 - 0.25 * k, -0.55 * k + 0.2), pIy: 0.3 * lim(k), pIz: 0.42 * q, pDy: 0.3 * lim(-k), pDz: -0.42 * q, y: 0.1 * abs(k), ade: 0.13, lad: 0.04 * k }; } },
  aplaude: { ojos: 'feliz', f: (t) => { const k = 0.14 + 0.42 * abs(s(t * 11)); return { ...manos(k, 1.62, 1.1, 0.9, -0.5, 0), y: 0.05 * abs(s(t * 5.5)), cz: 0.06 * s(t * 5.5), son: 1 }; } },
  lupa: { ojos: 'normal', f: (t) => ({ ...der(0.62, 2.42, 1.1, 0.8, -0.8, 0), ...izq(-1.15, 1.0, 0.5), ade: 0.12, cy: 0.22 * s(t * 1.8), giro: 0.16 * s(t * 1.8), ca: 0.4, son: 0.1 }) },
  se_tapa: { ojos: 'sorpresa', f: (t) => ({ ...manos(0.55, 2.42, 1.0, 0.9, -0.5, 0), est: 0.93, ch: -0.08, cx: 0.08, lad: 0.02 * s(t * 30), ce: 1, son: -0.6 }) },
  salta: { ojos: 'feliz', f: (t) => { const h = loma(t, 0.18, 0.72); return { ...manos(1.5, 1.4 + 1.3 * h, 0.3), est: 1 - 0.16 * loma(t, 0, 0.2) + 0.12 * h - 0.12 * loma(t, 0.7, 0.95), y: 1.15 * h, pIy: 0.2 * h, pDy: 0.2 * h, son: 1 }; } },
  enojo: { ojos: 'enojo', f: (t) => ({ ...manos(1.18, 0.95, 0.35, 1, -0.1, 0.1), ade: 0.09, cx: 0.06, ca: 1, son: -0.7, lad: 0.015 * s(t * 28) }) },
  robot: { ojos: 'normal', f: (_t, T) => { const k = Math.floor(T / (PULSO_S / 2)) % 4, p = [[-1.6, 2.5, 1.5, 1.0], [-1.5, 1.0, 1.6, 2.5], [-1.6, 1.8, 1.6, 1.8], [-1.0, 1.4, 1.0, 1.4]][k]; return { ...izq(p[0], p[1], 0.5), ...der(p[2], p[3], 0.5), cy: [0.4, -0.4, 0, 0.2][k], lad: [0.08, -0.08, 0, 0][k], son: 0.2 }; } },
};
export const esGesto = (q: string) => q in GESTOS;

const LLAVES = Object.keys(P0) as (keyof Pose)[];
const FIJA: Pose = P0;

/** Pose en el segundo t: cada gesto entra con resorte sobre el anterior, así nunca hay saltos. */
export function poseEn(t: number, senales: Senal[], voz: number): Pose {
  const p: Pose = { ...FIJA };
  for (const g of senales) {
    if (g.en > t || !GESTOS[g.que]) continue;
    const k = res(t - g.en + 0.02, 13, 0.62);
    const meta = { ...FIJA, ...GESTOS[g.que].f(t - g.en, t) } as Pose;
    for (const q of LLAVES) p[q] = mezcla(p[q], meta[q], k);
  }
  // Vida: respiración, balanceo y cabeceo al hablar.
  p.est += 0.008 * s(t * 2.3);
  p.cy += 0.035 * s(t * 0.9 + 1);
  p.cz += 0.022 * s(t * 1.35);
  p.cx += 0.02 * s(t * 1.9) - 0.035 * voz;
  p.ch += 0.02 * voz;
  p.lad += 0.008 * s(t * 1.1);
  p.Dy += 0.02 * s(t * 2.3 + 0.4); p.Iy += 0.02 * s(t * 2.3);
  return p;
}
/** Gesto activo en t (para elegir los ojos). */
export const gestoEn = (t: number, senales: Senal[]) => {
  let g = 'quieto', en = 0;
  for (const x of senales) if (x.en <= t && GESTOS[x.que]) { g = x.que; en = x.en; }
  return { g, dt: t - en };
};
