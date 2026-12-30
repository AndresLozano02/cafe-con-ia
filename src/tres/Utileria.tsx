// Objetos 3D que ilustran la noticia. t = segundos desde que aparece; a = segundos desde la señal {accion} (negativo si no ha pasado).
// Origen en el piso, al centro. Alto máximo cercano a 3 y ancho cercano a 2.6.
import React from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { C } from '../tema';
import { lim, loma, res, suave } from '../movimiento';
import { Aro, Bola, Caja, Capsula, Cil, Cono, Extrusion, Pantalla, Roca, cabe, formaCorazon, formaEstrella, formaFlecha, formaRayo, geo, letra, mat, redondo, useLienzo } from './base';
import { Flotan, Robotito } from './Robot';
import { Enjambre } from './Mundos';
import { fondoDe, pintaMarca } from '../marcas';

export interface PU { t: number; a: number; texto?: string; /** logo que se ve en la pieza */ marca?: string; marcas?: string[] }
const s = Math.sin, PI = Math.PI;
const cuadro = (t: number) => Math.floor(t * 30);
/** Mosaico con el logo de una marca, para pegarlo en cualquier pieza. */
const usaLogo = (n: string | undefined, transp = false) => useLienzo(512, 512, (c, w) => { if (n) pintaMarca(c, n, 0, 0, w, transp ? w * 0.22 : 0, (x, a, b, an, k) => cabe(c, x, a, b, an, k)); }, [n]);
const Pegado: React.FC<{ n: string; lado: number } & Record<string, unknown>> = ({ n, lado, ...p }) => { const tex = usaLogo(n, true); return <Pantalla t={[lado, lado]} tex={tex} transp {...p} />; };

/** Bloque 3D con el logo de una empresa. Con {accion} brinca y da una vuelta completa. */
const Bloque: React.FC<{ n: string; lado: number; t: number; a: number; fase?: number } & Record<string, unknown>> = ({ n, lado, t, a, fase = 0, ...p }) => {
  const tex = usaLogo(n), salto = a > 0 ? loma(a, 0, 0.7) : 0, g = lado * 0.3;
  return (
    <group {...p}>
      <group position={[0, salto * 0.8, 0]} rotation={[0, -0.22 + 0.2 * s(t * 1.5 + fase) + (a > 0 ? PI * 2 * suave(a, 0, 0.75) : 0), 0.035 * s(t * 2.1 + fase)]}>
        <Caja t={[lado, lado, g]} r={lado * 0.13} c={fondoDe(n)} m={{ brillo: 0.6 }} />
        {[1, -1].map((l) => <Pantalla key={l} t={[lado * 0.8, lado * 0.8]} tex={tex} position={[0, 0, l * (g / 2 + 0.006)]} rotation={[0, l < 0 ? PI : 0, 0]} />)}
      </group>
    </group>
  );
};
const Logotipo: React.FC<PU> = ({ t, a, marca = '?' }) => (
  <group>
    <Bloque n={marca} lado={2.35} t={t} a={a} position={[0, 1.62 + 0.09 * s(t * 2.2), 0]} />
    <Cil a={1.05} b={1.2} h={0.2} c={C.tinta} position={[0, 0.1, 0]} />
    {a > 0 && Array.from({ length: 9 }).map((_, i) => { const w = (i / 9) * PI * 2, u = lim(a / 0.8); return <group key={i} position={[Math.cos(w) * (1.2 + u * 0.9), 1.7 + s(w) * (1.2 + u * 0.9), 0.3]} scale={Math.max(0.001, 0.36 * s(PI * u))}><Extrusion nombre="estrella" forma={formaEstrella()} g={0.1} c={[C.amarillo, C.coral, C.turquesa][i % 3]} /></group>; })}
  </group>
);
/** Torre de dos o tres logos. Con {accion} brincan uno tras otro. */
const Logotipos: React.FC<PU> = ({ t, a, marcas = [] }) => {
  const m = marcas.slice(0, 3), lado = m.length > 2 ? 1.12 : 1.5;
  return <group>{m.map((n, i) => { const k = Math.max(0.001, res(t - i * 0.22, 13, 0.5)); return <Bloque key={n} n={n} lado={lado} t={t} a={a > -90 ? a - i * 0.18 : a} fase={i * 1.3} position={[(i % 2 ? 1 : -1) * 0.12, lado * 0.56 + (m.length - 1 - i) * lado * 1.08 + (1 - k) * 2.4, 0]} scale={k} />; })}</group>;
};


const Chipcito: React.FC<Record<string, unknown>> = (p) => (
  <group {...p}><Caja t={[0.5, 0.1, 0.5]} r={0.03} c="#2FC27A" m={{ emite: 0.35 }} /><Caja t={[0.3, 0.08, 0.3]} r={0.03} c="#16202F" position={[0, 0.08, 0]} /><Caja t={[0.17, 0.03, 0.17]} r={0} c="#B9FFD6" m={{ luz: true }} position={[0, 0.13, 0]} />{[-1, 1].map((l) => <Caja key={l} t={[0.06, 0.06, 0.42]} r={0} c={C.amarillo} position={[l * 0.27, 0, 0]} />)}</group>
);

const Camion: React.FC<PU & { franja?: string }> = ({ t, a, marca, franja = C.coral }) => {
  const abre = suave(a, 0, 0.45), v = 0.02 * s(t * 26), luz = Math.floor(t * 5) % 2;
  return (
    <group rotation={[0, -0.98, 0]} position={[0.55, v, -0.75]} scale={0.95}>
      <Caja t={[1.7, 1.85, 2.7]} r={0.07} c={C.blanco} position={[0, 1.4, -0.45]} /><Caja t={[1.74, 0.5, 2.3]} r={0.03} c={franja} position={[0, 1.42, -0.45]} />
      <Caja t={[1.5, 1.62, 0.06]} r={0} c="#0B1626" position={[0, 1.4, 0.9]} />{marca && <Pegado n={marca} lado={1.34} position={[0.885, 1.42, -0.45]} rotation={[0, PI / 2, 0]} />}
      <Caja t={[1.76, 0.22, 2.8]} r={0.05} c={C.tinta} position={[0, 0.52, -0.45]} />
      <Caja t={[1.62, 1.6, 1.15]} r={0.2} c={C.azul} position={[0, 1.18, -2.5]} /><Caja t={[1.66, 0.55, 0.62]} r={0.08} c="#BFE6FF" m={{ brillo: 0.85 }} position={[0, 1.52, -2.68]} />
      {[-1, 1].map((l) => <group key={l} position={[l * 0.84, 1.4, 0.93]} rotation={[0, l * 2.2 * abre, 0]}><Caja t={[0.83, 1.72, 0.07]} r={0.02} c="#E6EBF3" position={[-l * 0.42, 0, 0]} /><Caja t={[0.06, 0.8, 0.09]} r={0.02} c={C.gris} position={[-l * 0.7, 0, 0.04]} /></group>)}
      {[-0.72, 0.72].flatMap((x) => [-2.5, -1.15, 0.4].map((z) => <group key={`${x}${z}`} position={[x, 0.37, z]} rotation={[0, 0, PI / 2]}><Cil a={0.37} h={0.26} n={20} c="#1C2130" /><Cil a={0.17} h={0.28} n={12} c="#C9D3E3" /></group>))}
      {[-0.7, 0.7].map((x) => <Bola key={x} r={0.1} n={10} c={luz ? '#FF4D4D' : '#8A2230'} m={{ luz: true }} position={[x, 0.55, 0.98]} />)}
      {a > 0 && <Caja t={[1.3, 1.4, 0.05]} r={0} c="#5BF5B0" m={{ luz: true, op: 0.28 + 0.12 * s(t * 9) }} position={[0, 1.38, 0.95]} />}
      {a > 0.05 && Array.from({ length: 12 }).map((_, i) => { const u = lim((a - 0.12 - i * 0.075) / 0.75), x = ((i % 4) - 1.5) * 0.46; return u > 0 ? <Chipcito key={i} position={[x * (1 + u * 0.9), 0.95 + s(PI * u) * 1.25 - u * (0.84 - Math.floor(i / 4) * 0.12), 0.95 + u * (0.75 + (i % 3) * 0.42)]} rotation={[u * 6.28, i + u * 2, 0]} scale={1.05} /> : null; })}
    </group>
  );
};

const Camiones: React.FC<PU> = (p) => <group><group position={[-1.15, 0, -4.4]}><Camion {...p} a={p.a - 0.5} t={p.t + 0.7} franja={C.amarillo} /></group><group position={[0.18, 0, 0.35]}><Camion {...p} /></group></group>;

/** Botón de Instagram para el cierre: con {accion} se hunde y cambia a "Siguiendo". */
const Seguir: React.FC<PU> = ({ t, a, texto }) => {
  const ya = a > 0.08, hunde = a > 0 ? loma(a, 0, 0.26) : 0, k = 1 + (ya ? 0.12 * loma(a, 0.1, 0.42) : 0.035 * s(t * 6));
  const tex = useLienzo(900, 300, (c, w, h) => {
    c.fillStyle = ya ? C.turquesa : C.azul; c.fillRect(0, 0, w, h); c.fillStyle = '#FFF';
    if (!ya) return cabe(c, texto ?? 'Seguir', w / 2, h / 2 + 8, 760, 190);
    cabe(c, 'Siguiendo', w / 2 + 62, h / 2 + 8, 640, 150); c.strokeStyle = '#FFF'; c.lineWidth = 30; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(66, 155); c.lineTo(108, 197); c.lineTo(178, 106); c.stroke();
  }, [ya, texto]);
  return (
    <group position={[-0.28, 1.5 + 0.07 * s(t * 2.4), 0]} rotation={[0, -0.16 + 0.07 * s(t * 1.4), 0.03 * s(t * 2)]} scale={k * 1.02}>
      <Caja t={[3.0, 1.16, 0.3]} r={0.15} c={C.blanco} position={[0, 0, -0.1]} />
      <group position={[0, 0, 0.12 - 0.16 * hunde]}><Caja t={[2.72, 0.9, 0.3]} r={0.14} c={ya ? C.turquesa : C.azul} /><Pantalla t={[2.4, 0.8]} tex={tex} position={[0, 0, 0.153]} /></group>
      {ya && Array.from({ length: 8 }).map((_, i) => { const w = (i / 8) * PI * 2 + 0.3, u = lim(a / 0.7); return <group key={i} position={[Math.cos(w) * (1.5 + u * 0.7), s(w) * (0.6 + u * 0.7), 0.1]} scale={0.34 * s(PI * u)}><Extrusion nombre="estrella" forma={formaEstrella()} g={0.1} c={[C.amarillo, C.coral][i % 2]} /></group>; })}
    </group>
  );
};

/** Botón ancho con texto, para los cierres. Se hunde y cambia con {accion}. */
const Pildora: React.FC<{ txt: string; ya: string; a: number; c: string; y?: number }> = ({ txt, ya, a, c, y = 0.52 }) => {
  const on = a > 0.08, hunde = a > 0 ? loma(a, 0, 0.26) : 0;
  const tex = useLienzo(900, 260, (x, w, h) => { x.fillStyle = on ? C.turquesa : c; x.fillRect(0, 0, w, h); x.fillStyle = '#FFF'; cabe(x, on ? ya : txt, w / 2, h / 2 + 8, 800, 176); }, [on, txt, ya, c]);
  return <group position={[0, y, 0]}><Caja t={[3.0, 1.02, 0.3]} r={0.15} c={C.blanco} position={[0, 0, -0.1]} /><group position={[0, 0, 0.12 - 0.16 * hunde]}><Caja t={[2.74, 0.78, 0.3]} r={0.14} c={on ? C.turquesa : c} /><Pantalla t={[2.42, 0.7]} tex={tex} position={[0, 0, 0.153]} /></group></group>;
};
const avion = () => { const g = new THREE.BufferGeometry(), N = [1.25, 0, 0], L = [-1, 0.2, 0.95], R = [-1, 0.2, -0.95], M = [-0.78, 0.02, 0], K = [-0.92, -0.5, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute([N, L, M, N, M, R, N, M, K, N, K, M].flat(), 3)); g.computeVertexNormals(); return g; };
/** Avión de papel para "mándaselo a alguien". Con {accion} da una vuelta y sale el corazón. */
const Enviar: React.FC<PU> = ({ t, a, texto }) => {
  const w = a > 0 ? PI * 2 * suave(a, 0, 1) : 0, sube = a > 0 ? 0.75 * (1 - Math.cos(w)) : 0;
  return (
    <group position={[-0.2, 0.35, 0]} rotation={[0, -0.14 + 0.05 * s(t * 1.4), 0]}>
      <Pildora txt={texto ?? 'Enviar'} ya="¡Enviado!" a={a} c={C.azul} />
      <group position={[0.05 + 0.95 * s(w), 2.02 + sube + 0.12 * s(t * 2.6), 0.35]} rotation={[0.62, -0.42, 0.34 + w + 0.07 * s(t * 2.1)]} scale={1.02}><mesh geometry={geo('avion-papel', avion)} material={mat('#FFFFFF', { doble: true, poli: true, emite: 0.22 })} castShadow /></group>
      {[0, 1, 2, 3].map((i) => { const u = lim(t * 3 - i * 0.5) * (a > 0 ? lim(1 - a * 4) : 1); return <Capsula key={i} r={0.05} l={0.17} c={C.blanco} m={{ luz: true }} position={[-1.2 - i * 0.3, 1.62 - i * 0.12 + 0.1 * s(t * 2.6 - i * 0.5), 0.2]} rotation={[0, 0, PI / 2 + 0.36]} scale={Math.max(0.001, u * (1 - i * 0.16))} sinSombra />; })}
      {a > 0.5 && <Flotan t={a - 0.5} dur={1.8} position={[0, 2, 0.7]} ancho={2.4} n={7} />}
    </group>
  );
};
const formaListon = () => { const f = new THREE.Shape(); f.moveTo(-0.62, 1.02); f.lineTo(0.62, 1.02); f.lineTo(0.62, -0.95); f.lineTo(0, -0.42); f.lineTo(-0.62, -0.95); f.closePath(); return f; };
/** Listón de "guardar". Con {accion} cae a su lugar y se pinta. */
const Guardar: React.FC<PU> = ({ t, a, texto }) => {
  const ya = a > 0.08, cae = a > 0 ? loma(a, 0, 0.5) : 0;
  return (
    <group position={[-0.2, 0.35, 0]} rotation={[0, -0.14 + 0.05 * s(t * 1.4), 0]}>
      <Pildora txt={texto ?? 'Guardar'} ya="Guardado" a={a} c={C.azul} />
      <group position={[0, 2.22 + 0.5 * cae + 0.07 * s(t * 2.4), 0.1]} rotation={[0, (ya ? PI * 2 * suave(a, 0, 0.7) : 0) + 0.24 * s(t * 1.5), 0.05 * s(t * 2)]}><Extrusion nombre="liston" forma={formaListon} g={0.3} c={ya ? C.amarillo : C.blanco} m={{ brillo: 0.5 }} /></group>
      {ya && Array.from({ length: 8 }).map((_, i) => { const w = (i / 8) * PI * 2 + 0.3, u = lim(a / 0.8); return <group key={i} position={[Math.cos(w) * (0.9 + u * 0.9), 2.2 + s(w) * (0.9 + u * 0.8), 0.3]} scale={Math.max(0.001, 0.34 * s(PI * u))}><Extrusion nombre="estrella" forma={formaEstrella()} g={0.1} c={[C.amarillo, C.coral][i % 2]} /></group>; })}
    </group>
  );
};

const Boda: React.FC<PU> = ({ t }) => (
  <group>
    <group position={[0, 0, -0.75]}>
      <Aro r={1.32} g={0.1} arco={PI} c="#FFFFFF" position={[0, 1.55, 0]} />{[-1, 1].map((l) => <Cil key={l} a={0.1} h={1.55} c="#FFFFFF" position={[l * 1.32, 0.78, 0]} />)}
      {Array.from({ length: 19 }).map((_, i) => { const w = (i / 18) * PI, k = Math.max(0.001, res(t - 0.2 - i * 0.03, 14, 0.5)); return <Roca key={i} r={0.2} c={[C.rosa, '#FFFFFF', C.coral, '#7CC45C'][i % 4]} position={[Math.cos(w) * 1.32, 1.55 + s(w) * 1.32, 0.07]} scale={k} rotation={[i, i, 0]} />; })}
    </group>
    <Robotito t={t} gesto={s(t * 1.4) > 0.2 ? 'corazon' : 'baila'} color={0} accesorios={['copa', 'monio']} position={[-0.62, 0, 0.1]} rotation={[0, 0.42, 0]} k={0.45} ojos="corazon" />
    <Robotito t={t + 0.7} gesto="aplaude" color={1} accesorios={['velo']} position={[0.62, 0, 0.1]} rotation={[0, -0.42, 0]} k={0.45} ojos="feliz" />
    <Flotan t={t - 0.4} position={[0, 1.7, 0.5]} ancho={2.6} n={8} />
  </group>
);
const Agentes: React.FC<PU> = ({ t, a }) => (
  <group>{[[-0.85, 0.35, 0], [0.05, -0.35, 2], [0.95, 0.35, 3]].map(([x, z, c], i) => <Robotito key={i} t={t + i * 0.8} color={c} gesto={a > 0 ? 'celebra' : ['explica', 'piensa', 'robot'][i]} accesorios={i === 1 ? ['audifonos'] : undefined} k={0.4} position={[x, 0, z]} rotation={[0, -x * 0.25, 0]} />)}</group>
);

const Telefono: React.FC<PU> = ({ t, a, texto, marca }) => {
  const tex = useLienzo(500, 1000, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#EAF1FF'); g.addColorStop(1, '#D3E2FF'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = C.azul; c.fillRect(0, 0, w, 150); c.fillStyle = '#FFF'; cabe(c, (texto ?? marca ?? 'Chat con IA').replace(/\s*\/\s*/g, ' '), w / 2, 90, 400, 60);
    if (marca) { const k = res(t - 0.12, 13, 0.5) * 300; if (k > 4) pintaMarca(c, marca, w / 2 - k / 2, 380 - k / 2, k, k * 0.23, (x, p, q, an, z) => cabe(c, x, p, q, an, z)); }
    const m: [number, number, number, string][] = [[0.3, 0, 300, '#FFFFFF'], [0.9, 1, 260, '#BFD4FF'], [1.6, 0, 340, '#FFFFFF'], [2.3, 1, 200, '#BFD4FF'], [3.1, 0, 310, '#FFFFFF']];
    if (marca) m.splice(0, 3); // con logo, los mensajes van debajo
    m.forEach(([en, yo, an, col], i) => { const k = res(t - en, 15, 0.6); if (k <= 0) return; const y = (marca ? 610 : 190) + i * 150; c.save(); c.translate(yo ? w - 30 : 30, y); c.scale(k, k); c.fillStyle = col; redondo(c, yo ? -an : 0, 0, an, 118, 34); c.fill(); c.fillStyle = '#8DA3C7'; for (let j = 0; j < 2; j++) { redondo(c, (yo ? -an : 0) + 30, 32 + j * 34, an - 60 - j * 70, 18, 9); c.fill(); } c.restore(); });
  }, [cuadro(t), texto, marca]);
  return (
    <group position={[0, 1.55 + 0.05 * s(t * 2), 0]} rotation={[0, -0.32 + 0.1 * s(t * 1.2), 0.05 + (a > 0 ? 0.05 * s(a * 40) * Math.max(0, 1 - a) : 0)]}>
      <Caja t={[1.52, 2.9, 0.2]} r={0.09} c={C.tinta} m={{ brillo: 0.7 }} /><Pantalla t={[1.36, 2.7]} tex={tex} position={[0, 0, 0.106]} /><Caja t={[0.4, 0.07, 0.03]} r={0.01} c={C.tinta} position={[0, 1.27, 0.108]} />
    </group>
  );
};
const Laptop: React.FC<PU> = ({ t, texto, marca }) => {
  const tex = useLienzo(800, 520, (c, w, h) => {
    c.fillStyle = '#131C31'; c.fillRect(0, 0, w, h); c.fillStyle = '#22304F'; c.fillRect(0, 0, w, 54);
    ['#FF6B6B', '#FFD166', '#5BF5B0'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(34 + i * 36, 27, 11, 0, 7); c.fill(); });
    if (texto) { c.fillStyle = '#FFF'; cabe(c, texto.replace(/\s*\/\s*/g, ' '), w / 2, 27, 420, 34); }
    const total = t * 46;
    let u = 0;
    for (let i = 0; i < 26; i++) {
      const an = 5 + Math.floor(random('cl' + i) * 14), sang = Math.floor(random('cs' + i) * 3), f = i - Math.max(0, Math.floor(total / 12) - 8);
      const n = lim(total - u, 0, an); u += an;
      if (f < 0 || f > 9 || n <= 0) continue;
      c.fillStyle = ['#6FE3FF', '#FFB86B', '#B7F58C', '#FF8FB1', '#C9B6FF'][i % 5]; redondo(c, 40 + sang * 44, 82 + f * 43, n * 27, 20, 10); c.fill();
    }
    if (marca) { c.fillStyle = 'rgba(12,18,34,0.55)'; c.fillRect(0, 54, w, h - 54); const k = res(t - 0.3, 13, 0.5) * 300; if (k > 4) pintaMarca(c, marca, w / 2 - k / 2, 290 - k / 2, k, k * 0.23, (x, p, q, an, z) => cabe(c, x, p, q, an, z)); }
  }, [cuadro(t), texto, marca]);
  return (
    <group position={[0, 0.1, 0]} rotation={[0, -0.3, 0]}>
      <Caja t={[2.5, 0.13, 1.6]} r={0.06} c="#C9D3E3" position={[0, 0.08, 0.3]} /><Caja t={[2.1, 0.02, 0.85]} r={0} c="#5B6A86" position={[0, 0.155, 0.2]} />
      <group position={[0, 0.14, -0.48]} rotation={[-0.2 - 1.3 * (1 - suave(t, 0.1, 0.5)) * -1, 0, 0]}><Caja t={[2.5, 1.72, 0.1]} r={0.05} c="#C9D3E3" position={[0, 0.88, 0]} /><Pantalla t={[2.32, 1.51]} tex={tex} position={[0, 0.9, 0.056]} /></group>
    </group>
  );
};

const grafica = (sube: boolean): React.FC<PU> => function Grafica({ t }) {
  const h = sube ? [0.6, 0.95, 1.35, 1.85, 2.5] : [2.5, 1.95, 1.4, 0.9, 0.45];
  return (
    <group rotation={[0, -0.28, 0]}>
      <Caja t={[2.75, 0.14, 0.95]} r={0.05} c={C.tinta} position={[0, 0.07, 0]} />
      {h.map((y, i) => { const k = Math.max(0.01, res(t - 0.15 - i * 0.13, 11, 0.55)) * y; return <Caja key={i} t={[0.4, 1, 0.5]} r={0.05} c={sube ? ['#7BD8CC', '#4FC6B7', '#2FB5A5', C.turquesa, C.amarillo][i] : ['#7BD8CC', '#FFC27A', '#FF9E6B', '#FF7D5C', '#E94B3C'][i]} position={[-1.02 + i * 0.51, 0.14 + k / 2, 0]} scale={[1, k, 1]} />; })}
      <group position={[sube ? 1.0 : 0.95, sube ? 3.05 + 0.1 * s(t * 5) : 1.5 - 0.1 * s(t * 5), 0.1]} rotation={[0, 0, sube ? -0.35 : PI + 0.35]} scale={Math.max(0.001, res(t - 0.95, 13, 0.5)) * 0.85}><Extrusion nombre="flecha" forma={formaFlecha} c={sube ? C.verde : '#E94B3C'} /></group>
    </group>
  );
};

const Cohete: React.FC<PU> = ({ t, a }) => {
  const y = a > 0 ? 0.35 * a + 4.2 * a * a * a : 0, tiembla = a > -0.4 && a < 1.2 ? 0.025 * s(t * 70) : 0, prende = a > -0.5;
  return (
    <group>
      <group position={[tiembla, 0.55 + y, 0]}>
        <Capsula r={0.55} l={1.1} c={C.blanco} position={[0, 1.15, 0]} /><Cono r={0.53} h={0.85} c={C.coral} position={[0, 2.3, 0]} /><Aro r={0.24} g={0.07} c={C.coral} position={[0, 1.45, 0.52]} /><Cil a={0.23} h={0.06} c="#8FE3FF" m={{ emite: 0.4 }} position={[0, 1.45, 0.53]} rotation={[PI / 2, 0, 0]} />
        {[0, 1, 2].map((i) => <group key={i} rotation={[0, (i / 3) * PI * 2 + 0.5, 0]}><Caja t={[0.55, 0.8, 0.13]} r={0.05} c={C.coral} position={[0.66, 0.42, 0]} rotation={[0, 0, 0.32]} /></group>)}
        <Cil a={0.32} b={0.4} h={0.25} c={C.gris} position={[0, 0.12, 0]} />
        {prende && [0, 1, 2].map((i) => <Cono key={i} r={0.34 - i * 0.09} h={(1.25 - i * 0.25) * (0.85 + 0.25 * s(t * 50 + i))} n={14} c={[C.coral, C.amarillo, '#FFFFFF'][i]} m={{ luz: true }} position={[0, -0.5 + i * 0.12, i * 0.02]} rotation={[PI, 0, 0]} />)}
      </group>
      {prende && Array.from({ length: 12 }).map((_, i) => { const u = (t * 1.1 + i / 12) % 1, w = i * 2.4; return <Bola key={i} r={0.34} n={12} c="#FFFFFF" m={{ poli: true, emite: 0.3 }} position={[Math.cos(w) * u * 1.5, 0.2 + u * 0.35, s(w) * u * 0.9]} scale={Math.max(0.01, s(PI * u)) * 1.1 * lim((a + 0.5) * 2)} sinSombra />; })}
    </group>
  );
};

const Moneda: React.FC<Record<string, unknown>> = (p) => (
  <group {...p}><Cil a={0.42} h={0.13} c={C.amarillo} m={{ metal: 0.3, brillo: 0.65 }} /><Cil a={0.33} h={0.145} c="#FFDD75" m={{ metal: 0.3, brillo: 0.65 }} /></group>
);
const Monedas: React.FC<PU> = ({ t, a }) => (
  <group>
    {[[-0.75, 5, 0.1], [0.2, 9, -0.25], [1.0, 6, 0.2]].flatMap(([x, n, z], j) => Array.from({ length: n }).map((_, i) => { const k = lim((t - 0.1 - i * 0.06 - j * 0.1) / 0.28); return k > 0 ? <Moneda key={`${j}${i}`} position={[x + 0.04 * s(i * 3 + j), 0.07 + i * 0.145 + (1 - k * k) * 3, z]} rotation={[0, i, 0]} /> : null; }))}
    {a > 0 && Array.from({ length: 16 }).map((_, i) => { const u = a * 1.5 - i * 0.09; return u > 0 && u < 1.6 ? <Moneda key={'l' + i} position={[(random('mo' + i) - 0.5) * 4, 5.4 - u * u * 4.2, (random('mz' + i) - 0.5) * 1.8 + 0.6]} rotation={[u * 9 + i, 0, u * 7]} scale={0.72} /> : null; })}
  </group>
);

const Chip: React.FC<PU> = ({ t, a, texto, marca }) => {
  const tex = useLienzo(512, 512, (c, w, h) => {
    c.fillStyle = '#1B2438'; c.fillRect(0, 0, w, h); const k = 0.55 + 0.45 * s(t * 5); c.strokeStyle = `rgba(118,242,168,${0.45 + 0.55 * k})`; c.lineWidth = 12; redondo(c, 60, 60, w - 120, h - 120, 40); c.stroke();
    if (marca) return pintaMarca(c, marca, 116, 116, w - 232, 50, (x, a1, b1, an, z) => cabe(c, x, a1, b1, an, z));
    c.fillStyle = '#EAFBF1'; const p = (texto ?? 'IA').split('/'); p.forEach((x, i) => cabe(c, x.trim(), w / 2, h / 2 + (i - (p.length - 1) / 2) * 110 + 8, 330, p.length > 1 ? 110 : 210));
  }, [cuadro(t), texto, marca]);
  return (
    <group position={[0, 1.5 + 0.09 * s(t * 2.2), 0]} rotation={[0.08, -0.38 + 0.22 * s(t * 1.1) + (a > 0 ? 6.28 * suave(a, 0, 0.8) : 0), 0.03]}>
      <Caja t={[2.2, 2.2, 0.24]} r={0.09} c="#1F7A4D" /><Caja t={[1.6, 1.6, 0.2]} r={0.07} c="#1B2438" position={[0, 0, 0.16]} m={{ brillo: 0.7 }} /><Pantalla t={[1.46, 1.46]} tex={tex} position={[0, 0, 0.267]} />
      {[0, 1, 2, 3].flatMap((l) => Array.from({ length: 6 }).map((_, i) => <group key={`${l}${i}`} rotation={[0, 0, (l * PI) / 2]}><Caja t={[0.13, 0.3, 0.08]} r={0.02} c={C.amarillo} m={{ metal: 0.4, brillo: 0.7 }} position={[-0.82 + i * 0.328, 1.22, 0]} /></group>))}
    </group>
  );
};

const Candado: React.FC<PU> = ({ t, a }) => {
  const cierra = a > 0 ? lim(res(a, 20, 0.5), 0, 1.1) : 0;
  return (
    <group position={[0, 0.05, 0]} rotation={[0, -0.25 + 0.08 * s(t * 1.5), a > 0 ? 0.08 * s(a * 34) * Math.max(0, 1 - a * 1.6) : 0]}>
      <group position={[0, 1.5 + 0.42 * (1 - cierra), 0]}><Aro r={0.55} g={0.13} arco={PI} c="#C4CEDD" m={{ metal: 0.45, brillo: 0.7 }} position={[0, 0.42, 0]} /><Cil a={0.13} h={0.62} c="#C4CEDD" m={{ metal: 0.45, brillo: 0.7 }} position={[-0.55, 0.15, 0]} /><Cil a={0.13} h={0.35} c="#C4CEDD" m={{ metal: 0.45, brillo: 0.7 }} position={[0.55, 0.28, 0]} /></group>
      <Caja t={[1.85, 1.5, 0.72]} r={0.22} c={C.amarillo} position={[0, 0.8, 0]} /><Cil a={0.2} h={0.1} c={C.tinta} position={[0, 0.92, 0.35]} rotation={[PI / 2, 0, 0]} /><Caja t={[0.15, 0.42, 0.1]} r={0.04} c={C.tinta} position={[0, 0.65, 0.35]} />
    </group>
  );
};
const Foco: React.FC<PU> = ({ t, a }) => {
  const on = a > 0 || (a < 0 && t > 0.8 && a === -99);
  return (
    <group position={[0, 0.35 + 0.08 * s(t * 2), 0]}>
      <Bola r={0.92} c={on ? '#FFE27A' : '#D7E3EE'} m={on ? { emite: 0.75 } : { brillo: 0.8 }} position={[0, 1.7, 0]} /><Cil a={0.52} b={0.42} h={0.5} c={on ? '#FFE27A' : '#D7E3EE'} m={on ? { emite: 0.6 } : {}} position={[0, 0.85, 0]} />
      {[0, 1, 2].map((i) => <Aro key={i} r={0.36} g={0.085} c="#A9B4C6" m={{ metal: 0.4, brillo: 0.6 }} position={[0, 0.52 - i * 0.16, 0]} rotation={[PI / 2, 0, 0]} />)}
      {on && Array.from({ length: 9 }).map((_, i) => { const w = (i / 9) * PI * 2 + t * 0.6; return <Capsula key={i} r={0.055} l={0.34} c={C.amarillo} m={{ luz: true }} position={[Math.cos(w) * 1.42, 1.7 + s(w) * 1.42, 0]} rotation={[0, 0, w - PI / 2]} scale={0.8 + 0.35 * s(t * 8 + i)} />; })}
    </group>
  );
};
const Mundo: React.FC<PU> = ({ t }) => (
  <group position={[0, 1.6 + 0.06 * s(t * 2), 0]} rotation={[0.25, 0, 0.3]}>
    <group rotation={[0, t * 0.9, 0]}><Roca r={1.18} d={4} c="#3E8FD8" />{([[0.3, 0.5, 1, 0.62], [-0.8, 0.3, 0.75, 0.5], [0.95, -0.1, 0.5, 0.55], [-0.3, -0.7, 0.85, 0.42], [0.2, 0.6, -0.95, 0.66], [-0.9, -0.2, -0.65, 0.55], [0.7, -0.6, -0.65, 0.45]] as const).map(([x, y, z, r], i) => <Roca key={i} r={r} d={2} irregular={0.35} semilla={i * 2} c="#57B971" position={new THREE.Vector3(x, y, z).normalize().multiplyScalar(0.76)} />)}</group>
    <Aro r={1.62} g={0.035} c={C.amarillo} rotation={[1.2, 0.3 * s(t), 0]} /><Bola r={0.12} c={C.coral} position={[1.62 * Math.cos(t * 2.4), 0.55 * s(t * 2.4), 1.5 * s(t * 2.4)]} />
  </group>
);
const Balanza: React.FC<PU> = ({ t, a }) => {
  const w = 0.24 * s(t * 1.8) * (a > 0 ? Math.max(0, 1 - a) : 1) + (a > 0 ? 0.3 * res(a, 7, 0.4) : 0);
  return (
    <group>
      <Cil a={0.62} b={0.72} h={0.2} c="#8A5532" position={[0, 0.1, 0]} /><Cil a={0.09} h={2.3} c={C.amarillo} m={{ metal: 0.35, brillo: 0.7 }} position={[0, 1.3, 0]} /><Bola r={0.17} c={C.amarillo} m={{ metal: 0.35, brillo: 0.7 }} position={[0, 2.52, 0]} />
      <group position={[0, 2.38, 0]} rotation={[0, 0, w]}><Capsula r={0.07} l={2.0} c={C.amarillo} m={{ metal: 0.35, brillo: 0.7 }} rotation={[0, 0, PI / 2]} />
        {[-1, 1].map((l) => <group key={l} position={[l * 1.02, 0, 0]} rotation={[0, 0, -w]}>{[-0.3, 0.3].map((x) => <Cil key={x} a={0.018} h={0.98} n={6} c={C.gris} position={[x / 2, -0.47, 0]} rotation={[0, 0, x * 1.05]} />)}<Cil a={0.52} b={0.3} h={0.17} c={C.amarillo} m={{ metal: 0.35, brillo: 0.7 }} position={[0, -1.0, 0]} /></group>)}</group>
    </group>
  );
};
const Trofeo: React.FC<PU> = ({ t, texto }) => (
  <group rotation={[0, 0.35 * s(t * 1.4), 0]}>
    <Caja t={[1.15, 0.5, 0.95]} r={0.07} c={C.tinta} position={[0, 0.25, 0]} /><Cil a={0.14} b={0.3} h={0.6} c={C.amarillo} m={{ metal: 0.35, brillo: 0.75 }} position={[0, 0.78, 0]} /><Cil a={0.78} b={0.36} h={1.2} c={C.amarillo} m={{ metal: 0.35, brillo: 0.75 }} position={[0, 1.65, 0]} />
    {[-1, 1].map((l) => <Aro key={l} r={0.36} g={0.08} c={C.amarillo} m={{ metal: 0.35, brillo: 0.75 }} position={[l * 0.78, 1.75, 0]} />)}
    <group position={[0, 1.7, 0.7]}><Extrusion nombre="estrella" forma={formaEstrella()} g={0.12} c={texto ? C.coral : C.blanco} scale={0.85} /></group>
    {[0, 1, 2, 3].map((i) => <group key={i} position={[1.25 * Math.cos(i * 1.7 + 0.4), 1.3 + 0.55 * i, 0.4]} scale={0.28 * Math.max(0, s(t * 4 + i * 1.6))}><Extrusion nombre="chispa" forma={formaEstrella(4, 0.6, 0.16)} g={0.08} c="#FFF3B0" m={{ luz: true }} /></group>)}
  </group>
);
const Regalo: React.FC<PU> = ({ t, a }) => {
  const u = a > 0 ? a : 0, tiembla = a < 0 ? 0.05 * s(t * 22) * Math.max(0, s(t * 2.6)) : 0;
  return (
    <group rotation={[0, -0.35, tiembla]}>
      <Caja t={[1.9, 1.5, 1.7]} r={0.08} c={C.coral} position={[0, 0.76, 0]} /><Caja t={[0.34, 1.52, 1.74]} r={0.03} c={C.amarillo} position={[0, 0.76, 0]} />
      <group position={[u * 1.1, 1.62 + u * 4.2 - u * u * 3.6, -u * 0.8]} rotation={[-u * 4, 0, -u * 5]}><Caja t={[2.06, 0.34, 1.86]} r={0.07} c="#FF7F61" /><Caja t={[0.36, 0.36, 1.9]} r={0.03} c={C.amarillo} />{[-1, 1].map((l) => <Aro key={l} r={0.27} g={0.085} c={C.amarillo} position={[l * 0.28, 0.34, 0]} rotation={[0, 0.3, l * 0.5]} />)}</group>
      {a > 0 && Array.from({ length: 14 }).map((_, i) => { const v = lim(a / 1.3), w = i * 2.4; return <group key={i} position={[Math.cos(w) * v * 1.7, 1.4 + 3.6 * v - 2.6 * v * v + 0.2 * i * v, s(w) * v + 0.3]} rotation={[0, a * 4 + i, a * 3]} scale={0.42 * s(PI * lim(v * 0.96 + 0.04))}><Extrusion nombre={i % 2 ? 'estrella' : 'corazon'} forma={i % 2 ? formaEstrella() : formaCorazon} g={0.12} c={[C.amarillo, C.rosa, C.turquesa, C.azul][i % 4]} /></group>; })}
    </group>
  );
};
const Claqueta: React.FC<PU> = ({ t, a, texto }) => {
  const tex = useLienzo(640, 400, (c, w, h) => { c.fillStyle = '#1B2438'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFF'; const p = (texto ?? 'ESCENA IA').split('/'); p.forEach((x, i) => cabe(c, x.trim(), w / 2, p.length > 1 ? 90 + i * 100 : 140, 560, 100)); c.font = letra(56, 600); c.fillStyle = C.amarillo; c.fillText('TOMA 1', w / 2, p.length > 1 ? 300 : 270); }, [texto]);
  const ab = 0.5 * (a > 0 ? 1 - suave(a, 0, 0.12) : 0.75 + 0.25 * s(t * 3));
  const rayas = (y: number) => [0, 1, 2, 3, 4].map((i) => <Caja key={i} t={[0.26, 0.31, 0.02]} r={0} c="#FFFFFF" position={[-1.0 + i * 0.5, y, 0.1]} rotation={[0, 0, -0.45]} />);
  return <group position={[0, 0.25, 0]} rotation={[0, -0.25, 0.03]}><Caja t={[2.45, 1.6, 0.17]} r={0.05} c="#1B2438" position={[0, 0.8, 0]} /><Pantalla t={[2.28, 1.42]} tex={tex} position={[0, 0.78, 0.09]} /><Caja t={[2.45, 0.32, 0.18]} r={0.03} c="#1B2438" position={[0, 1.78, 0]} />{rayas(1.78)}<group position={[-1.2, 1.96, 0]} rotation={[0, 0, ab]}><group position={[1.2, 0.16, 0]}><Caja t={[2.45, 0.32, 0.18]} r={0.03} c="#1B2438" />{rayas(0)}</group></group></group>;
};
const Microfono: React.FC<PU> = ({ t }) => (
  <group>
    <Cil a={0.62} b={0.7} h={0.14} c={C.tinta} position={[0, 0.07, 0]} /><Cil a={0.06} h={1.5} c={C.gris} position={[0, 0.85, 0]} /><group position={[0, 1.95, 0]} rotation={[0.1, 0, 0.18 + 0.05 * s(t * 3)]}><Capsula r={0.46} l={0.55} c="#D5DDE9" m={{ metal: 0.35, brillo: 0.6 }} position={[0, 0.25, 0]} />{[0, 1, 2].map((i) => <Aro key={i} r={0.465} g={0.028} c={C.gris} position={[0, 0.05 + i * 0.22, 0]} rotation={[PI / 2, 0, 0]} />)}<Cil a={0.4} b={0.3} h={0.32} c={C.coral} position={[0, -0.42, 0]} /></group>
    {[0, 1, 2].map((i) => { const u = (t * 0.9 + i / 3) % 1; return <Aro key={i} r={0.75 + u * 0.9} g={0.035} arco={1.5} c={C.turquesa} m={{ luz: true, op: 1 - u }} position={[0, 2.2, 0]} rotation={[0, 0, -0.75]} />; })}
  </group>
);
const Escudo: React.FC<PU> = ({ t, a }) => {
  const f = () => { const q = new THREE.Shape(); q.moveTo(0, 1); q.bezierCurveTo(0.4, 0.86, 0.7, 0.8, 0.86, 0.78); q.bezierCurveTo(0.9, -0.1, 0.55, -0.72, 0, -1.05); q.bezierCurveTo(-0.55, -0.72, -0.9, -0.1, -0.86, 0.78); q.bezierCurveTo(-0.7, 0.8, -0.4, 0.86, 0, 1); return q; };
  return <group position={[0, 1.45 + 0.05 * s(t * 2), 0]} rotation={[0, 0.3 * s(t * 1.3), 0]} scale={1.15 + (a > 0 ? 0.16 * loma(a, 0, 0.35) : 0)}><Extrusion nombre="escudo" forma={f} g={0.22} c={C.azul} /><Extrusion nombre="escudo" forma={f} g={0.22} c="#6C90FF" scale={[0.8, 0.8, 1.15]} /><group position={[-0.06, -0.06, 0.24]} rotation={[0, 0, -0.75]}><Caja t={[0.17, 0.75, 0.14]} r={0.05} c={C.blanco} position={[0.16, 0.14, 0]} /><Caja t={[0.5, 0.17, 0.14]} r={0.05} c={C.blanco} position={[0, -0.18, 0]} /></group></group>;
};
const Red: React.FC<PU> = ({ t }) => {
  const n = [[-1, 0.75], [-1, 1.55], [-1, 2.35], [0, 0.4], [0, 1.15], [0, 1.95], [0, 2.7], [1, 1.1], [1, 2.0]];
  return (
    <group rotation={[0, 0.35 * s(t * 0.9), 0]}>
      {n.flatMap((p, i) => n.map((q, j) => (q[0] - p[0] === 1 ? { p, q, k: `${i}-${j}`, i, j } : null)).filter(Boolean)).map((e) => { const { p, q, k, i, j } = e!; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const u = (t * 1.2 + (i * 7 + j * 3) * 0.13) % 1; return <group key={k}><Cil a={0.022} h={l} n={6} c="#9FB4D8" position={[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0]} rotation={[0, 0, Math.atan2(q[1] - p[1], q[0] - p[0]) - PI / 2]} />{(i + j) % 2 === 0 && <Bola r={0.06} n={10} c={C.amarillo} m={{ luz: true }} position={[p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, 0]} />}</group>; })}
      {n.map((p, i) => <Bola key={i} r={0.23} c={[C.azul, C.turquesa, C.coral][p[0] + 1]} position={[p[0], p[1], 0]} scale={Math.max(0.01, res(t - i * 0.05, 14, 0.5)) * (1 + 0.1 * s(t * 5 + i))} />)}
    </group>
  );
};
const Globo: React.FC<PU> = ({ t, texto, marca }) => {
  const tex = useLienzo(700, 420, (c, w, h) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); c.fillStyle = C.tinta; const p = (texto ?? '¿?').split('/'); p.forEach((x, i) => cabe(c, x.trim(), w / 2, h / 2 + (i - (p.length - 1) / 2) * 130 + 6, 620, p.length > 1 ? 126 : 210)); }, [texto]);
  return <group position={[0, 1.75 + 0.08 * s(t * 2.2), 0]} rotation={[0, -0.18, 0.04 * s(t * 1.7)]}><Caja t={[2.5, 1.62, 0.34]} r={0.16} c={C.blanco} /><Cono r={0.3} h={0.75} n={4} c={C.blanco} position={[-0.85, -0.95, 0]} rotation={[PI, 0.78, 0.45]} scale={[1, 1, 0.55]} />{marca ? <Pegado n={marca} lado={1.26} position={[0, 0, 0.18]} /> : <Pantalla t={[2.2, 1.32]} tex={tex} position={[0, 0, 0.176]} />}</group>;
};
const Letrero: React.FC<PU> = ({ t, texto, marca }) => {
  const tex = useLienzo(800, 440, (c, w, h) => { c.fillStyle = '#A8693F'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8C5330'; c.lineWidth = 6; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(0, i * 110); c.lineTo(w, i * 110 + 6); c.stroke(); } c.fillStyle = '#FFF3DF'; if (marca) { pintaMarca(c, marca, texto ? 50 : 230, 50, 340, 70, (x, a, b, an, z) => cabe(c, x, a, b, an, z)); if (texto) { c.fillStyle = '#FFF3DF'; const q = texto.split('/'); q.forEach((x, i) => cabe(c, x.trim(), 590, h / 2 + (i - (q.length - 1) / 2) * 130, 350, 150)); } return; }
    const p = (texto ?? 'www').split('/'); p.forEach((x, i) => cabe(c, x.trim(), w / 2, h / 2 + (i - (p.length - 1) / 2) * 182 + 2, 720, p.length > 1 ? 190 : 250)); }, [texto, marca]);
  return <group rotation={[0, -0.2, 0.03 + 0.12 * s(t * 9) * Math.max(0, 1 - t * 0.9)]}>{[-0.75, 0.75].map((x) => <Cil key={x} a={0.09} b={0.11} h={2.1} n={8} c="#7B4A2E" m={{ poli: true }} position={[x, 1.05, -0.12]} />)}<Caja t={[2.6, 1.46, 0.18]} r={0.06} c="#A8693F" position={[0, 1.95, 0]} /><Pantalla t={[2.44, 1.32]} tex={tex} position={[0, 1.95, 0.096]} /></group>;
};
const Calendario: React.FC<PU> = ({ t, texto }) => {
  const tex = useLienzo(600, 600, (c, w, h) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); c.fillStyle = C.coral; c.fillRect(0, 0, w, 170); const [a, b] = (texto ?? 'HOY/!').split('/'); c.fillStyle = '#FFF'; cabe(c, a.trim(), w / 2, 90, 520, 110); c.fillStyle = C.tinta; cabe(c, (b ?? '').trim(), w / 2, 395, 520, 300); }, [texto]);
  return <group position={[0, 1.45, 0]} rotation={[-0.08, -0.25 + 0.06 * s(t * 2), 0]}><Caja t={[2.15, 2.25, 0.26]} r={0.09} c={C.tinta} /><Pantalla t={[1.98, 1.98]} tex={tex} position={[0, -0.04, 0.136]} />{[-0.6, 0.6].map((x) => <Aro key={x} r={0.15} g={0.05} c={C.gris} position={[x, 1.13, 0]} rotation={[0, PI / 2, 0]} />)}</group>;
};
const Auto: React.FC<PU> = ({ t, a }) => (
  <group position={[a > 0 ? 6 * a * a : 0, 0, 0]} rotation={[0, -0.5, 0]} scale={1.05}>
    <Caja t={[2.5, 0.68, 1.22]} r={0.22} c={C.turquesa} position={[0, 0.66, 0]} /><Caja t={[1.5, 0.66, 1.08]} r={0.24} c="#DDF6FF" m={{ brillo: 0.85 }} position={[-0.08, 1.2, 0]} /><Cil a={0.2} h={0.2} c={C.tinta} position={[-0.08, 1.62, 0]} rotation={[0, t * 8, 0]} /><Bola r={0.08} n={10} c={C.coral} m={{ luz: true }} position={[-0.08 + 0.16 * Math.cos(t * 8), 1.66, 0.16 * s(t * 8)]} />
    {[-0.78, 0.78].flatMap((x) => [-0.58, 0.58].map((z) => <group key={`${x}${z}`} position={[x, 0.33, z]} rotation={[PI / 2, t * 6, 0]}><Cil a={0.33} h={0.2} n={20} c="#1C2130" /><Cil a={0.15} h={0.215} n={6} c="#DCE3EE" /></group>))}
    {[-0.36, 0.36].map((z) => <Bola key={z} r={0.12} n={12} c="#FFF3B0" m={{ luz: true }} position={[1.22, 0.7, z]} />)}
  </group>
);
const Medicina: React.FC<PU> = ({ t, a }) => (
  <group position={[0, 1.45, 0]} rotation={[0, 0.4 * s(t * 1.2), 0]} scale={1 + 0.07 * Math.max(0, s(t * 6.6)) + (a > 0 ? 0.12 * loma(a, 0, 0.4) : 0)}><Extrusion nombre="corazon" forma={formaCorazon} g={0.32} bisel={0.09} c="#FF4F64" scale={[2.1, 2.1, 1.3]} /><Caja t={[0.22, 0.78, 0.16]} r={0.05} c={C.blanco} position={[0, 0.16, 0.34]} /><Caja t={[0.78, 0.22, 0.16]} r={0.05} c={C.blanco} position={[0, 0.16, 0.34]} /></group>
);
const Libro: React.FC<PU> = ({ t, a }) => {
  const ab = suave(t, 0.2, 0.7);
  return <group position={[0, 0.9 + 0.07 * s(t * 2), 0]} rotation={[0.62, 0, 0]}>{[-1, 1].map((l) => <group key={l} rotation={[0, -l * (0.25 + 1.2 * (1 - ab)), 0]}><Caja t={[1.2, 1.7, 0.1]} r={0.03} c={C.azul} position={[l * 0.62, 0, -0.05]} /><Caja t={[1.1, 1.58, 0.12]} r={0.02} c="#FFFBF0" position={[l * 0.58, 0, 0.04]} />{[0, 1, 2, 3, 4].map((i) => <Caja key={i} t={[0.8 - (i % 2) * 0.2, 0.07, 0.01]} r={0} c="#B7C3D9" position={[l * 0.58, 0.5 - i * 0.25, 0.106]} />)}</group>)}{[0, 1, 2, 3, 4].map((i) => { const u = (t * 0.5 + i / 5) % 1; return <group key={i} position={[(i - 2) * 0.42, 0.2, 0.3 + u * 1.7]} scale={0.32 * s(PI * u) * (a > 0 ? 1.4 : 1)}><Extrusion nombre="chispa" forma={formaEstrella(4, 0.6, 0.16)} g={0.08} c={C.amarillo} m={{ luz: true }} /></group>; })}</group>;
};
const Rayo: React.FC<PU> = ({ t, a }) => <group position={[0, 1.6 + 0.08 * s(t * 3), 0]} rotation={[0, 0.5 * s(t * 1.5), 0.06 * s(t * 20) * (a > 0 ? Math.max(0, 1 - a) : 0)]} scale={2.1}><Extrusion nombre="rayo" forma={formaRayo} g={0.26} c={C.amarillo} m={{ emite: 0.25 }} /></group>;
const Camara: React.FC<PU> = ({ t }) => (
  <group position={[0, 0.1, 0]} rotation={[0, -0.7 + 0.15 * s(t), 0]}>{[0, 1, 2].map((i) => <Capsula key={i} r={0.05} l={1.35} c={C.tinta} position={[0.36 * Math.cos(i * 2.1), 0.7, 0.36 * s(i * 2.1)]} rotation={[0.42 * s(i * 2.1), 0, -0.42 * Math.cos(i * 2.1)]} />)}<Caja t={[1.0, 0.85, 1.3]} r={0.12} c="#2A3657" position={[0, 1.75, 0]} /><Cil a={0.3} b={0.36} h={0.5} c={C.tinta} position={[0, 1.72, 0.85]} rotation={[PI / 2, 0, 0]} /><Cil a={0.25} h={0.06} c="#8FE3FF" m={{ brillo: 0.9, emite: 0.3 }} position={[0, 1.72, 1.11]} rotation={[PI / 2, 0, 0]} />{[-0.32, 0.36].map((z) => <Cil key={z} a={0.36} h={0.2} c={C.gris} position={[0, 2.5, z]} rotation={[t * 3, 0, PI / 2]} />)}<Bola r={0.08} n={10} c={Math.floor(t * 2) % 2 ? '#FF3B3B' : '#5A1D1D'} m={{ luz: true }} position={[0.3, 2.05, 0.67]} /></group>
);

/** Nombre para el guion -> pieza. */
export const UTILERIA: Record<string, React.FC<PU>> = {
  logo: Logotipo, logos: Logotipos, camion: Camion, camiones: Camiones, seguir: Seguir, enviar: Enviar, guardar: Guardar, boda: Boda, agentes: Agentes, telefono: Telefono, laptop: Laptop, sube: grafica(true), baja: grafica(false), cohete: Cohete, monedas: Monedas, chip: Chip,
  candado: Candado, foco: Foco, mundo: Mundo, balanza: Balanza, trofeo: Trofeo, regalo: Regalo, claqueta: Claqueta, microfono: Microfono, escudo: Escudo, red: Red,
  globo: Globo, letrero: Letrero, calendario: Calendario, auto: Auto, medicina: Medicina, libro: Libro, rayo: Rayo, camara: Camara,
};

// ---------- Efectos ----------
const COLORES = [C.coral, C.amarillo, C.turquesa, C.azul, '#FFFFFF', C.rosa];
/** Confeti que revienta y cae. */
export const Confeti: React.FC<{ t: number; n?: number }> = ({ t, n = 130 }) => (t <= 0 ? null : (
  <Enjambre n={n} g={geo('papel', () => new THREE.PlaneGeometry(0.17, 0.25))} m={mat('#FFFFFF', { luz: true, doble: true })} color={(i) => COLORES[i % 6]} f={(i, o) => {
    const l = i % 2 ? 1 : -1, v = 0.5 + random('cv' + i) * 0.9, k = 1 - Math.exp(-t * 2.6);
    o.position.set(l * 3.3 - l * k * v * 4.2 + 0.25 * s(t * 3 + i), 1.2 + k * (3.4 + random('ch' + i) * 5.2) - Math.max(0, t - 0.35) ** 1.25 * (1.15 + random('cg' + i) * 0.9), 1.6 + (random('cz' + i) - 0.5) * 3.4);
    o.rotation.set(t * (4 + (i % 5)) + i, t * (3 + (i % 3)) + i * 2, i);
    o.scale.setScalar(lim(t * 9) * lim((4.2 - t) * 1.4));
  }} />
));
/** Nubecitas de polvo al aterrizar. */
export const Polvo: React.FC<{ t: number; x?: number; c?: string }> = ({ t, x = 0, c = '#FFFFFF' }) => (t <= 0 || t > 0.75 ? null : (
  <group position={[x, 0, 0.4]}>{Array.from({ length: 12 }).map((_, i) => { const w = (i / 12) * PI * 2, u = 1 - (1 - t / 0.75) ** 2; return <Bola key={i} r={0.26} n={10} c={c} m={{ poli: true, emite: 0.35 }} position={[Math.cos(w) * (0.7 + u * 1.5), 0.14 + u * 0.3, s(w) * (0.4 + u)]} scale={Math.max(0.01, 1 - t / 0.75) * 1.15} sinSombra />; })}</group>
));
