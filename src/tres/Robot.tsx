// El conductor: robot con una tacita de café por antena. Brazos con cinemática inversa, cara dibujada y accesorios.
import React from 'react';
import * as THREE from 'three';
import { C } from '../tema';
import { GESTOS, Pose, Senal, gestoEn, lim, loma, mezcla, poseEn, suave } from '../movimiento';
import { Aro, Asiento, Bola, Caja, Capsula, Cil, Cono, DORADO, Extrusion, ORO, Pantalla, Roca, Torno, formaCorazon, formaEstrella, mat, tramo, useLienzo, Detalle } from './base';

export interface Colores { piel: string; fuerte: string; junta: string; luz: string }
const DE_CASA: Colores = { piel: C.crema, fuerte: C.coral, junta: C.turquesa, luz: C.cian };
export type Boca = [number, number];

// ---------- Cara ----------
const ojo = (c: CanvasRenderingContext2D, tipo: string, x: number, y: number, lado: number, abre: number, mx: number, my: number, luz: string, t: number) => {
  c.save(); c.translate(x, y); c.fillStyle = luz; c.strokeStyle = luz; c.lineCap = 'round'; c.lineJoin = 'round';
  if (tipo === 'feliz') { c.lineWidth = 34; c.beginPath(); c.arc(0, 26, 58, Math.PI * 1.06, Math.PI * 1.94); c.stroke(); }
  else if (tipo === 'cerrados') { c.lineWidth = 24; c.beginPath(); c.arc(0, -14, 52, Math.PI * 0.12, Math.PI * 0.88); c.stroke(); }
  else if (tipo === 'corazon') { const k = 1.5 + 0.14 * Math.sin(t * 12); c.scale(k * 100, -k * 100); c.beginPath(); c.moveTo(0, 0.3); c.bezierCurveTo(0, 0.62, -0.5, 0.72, -0.5, 0.3); c.bezierCurveTo(-0.5, 0, -0.2, -0.2, 0, -0.5); c.bezierCurveTo(0.2, -0.2, 0.5, 0, 0.5, 0.3); c.bezierCurveTo(0.5, 0.72, 0, 0.62, 0, 0.3); c.fillStyle = '#FF6F91'; c.fill(); }
  else if (tipo === 'estrella') { c.rotate(t * 1.5); c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 34 : 76, a = (i * Math.PI) / 5 - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = C.amarillo; c.fill(); }
  else if (tipo === 'dinero') { c.font = `800 170px Bricolage`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#7CF29A'; c.fillText('$', 0, 8); }
  else if (tipo === 'mareado') { c.lineWidth = 15; c.beginPath(); for (let i = 0; i < 60; i++) { const a = i * 0.28 + t * 6, r = i * 1.15; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); }
  else {
    const sor = tipo === 'sorpresa', w = sor ? 78 : 54, h = (sor ? 84 : 70) * Math.max(0.09, abre);
    c.beginPath(); c.ellipse(mx * 20, my * 16, w, h, 0, 0, Math.PI * 2); c.fill();
    if (abre > 0.5) {
      c.fillStyle = C.pantalla; c.beginPath(); c.ellipse(mx * 38, my * 30 + (sor ? 0 : 2), sor ? 26 : 25, sor ? 26 : 32, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(mx * 38 - 13, my * 30 - 20, 13, 0, Math.PI * 2); c.fill();
    }
    if (tipo === 'triste' || tipo === 'enojo') { // párpado inclinado
      const k = (tipo === 'triste' ? -1 : 1) * lado;
      c.fillStyle = C.pantalla; c.beginPath(); c.moveTo(-100, -110); c.lineTo(100, -110); c.lineTo(100, -30 + k * -34); c.lineTo(-100, -30 + k * 34); c.closePath(); c.fill();
    }
  }
  c.restore();
};
const pintaCara = (c: CanvasRenderingContext2D, w: number, h: number, tipo: string, abre: number, p: Pose, b: Boca, luz: string, t: number) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#16294B'); g.addColorStop(1, C.pantalla);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const cxm = w / 2 + p.mx * 16, ey = h * 0.43, dx = 232;
  ojo(c, tipo === 'guino' ? 'normal' : tipo, cxm - dx, ey, -1, abre, p.mx, p.my, luz, t);
  ojo(c, tipo === 'guino' ? 'feliz' : tipo, cxm + dx, ey, 1, abre, p.mx, p.my, luz, t);
  // cejas
  c.fillStyle = luz;
  for (const l of [-1, 1]) { c.save(); c.translate(cxm + l * dx, h * 0.17 - p.ce * 26); c.rotate(l * (0.06 - p.ca * 0.3) * -1 + l * -0.04); c.beginPath(); c.roundRect(-58, -13, 116, 26, 13); c.fill(); c.restore(); }
  // cachetes
  c.fillStyle = 'rgba(255,133,150,0.6)';
  for (const l of [-1, 1]) { c.beginPath(); c.ellipse(cxm + l * 350, h * 0.64, 50, 40, 0, 0, Math.PI * 2); c.fill(); }
  // boca
  const [a, r] = b, bx = cxm, by = h * 0.745;
  if (a < 0.07) {
    c.strokeStyle = luz; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath();
    if (tipo === 'sorpresa') { c.lineWidth = 18; c.ellipse(bx, by, 32, 38, 0, 0, Math.PI * 2); }
    else { const m = 58 * p.son; c.moveTo(bx - 78, by - m * 0.4); c.quadraticCurveTo(bx, by + m, bx + 78, by - m * 0.4); }
    c.stroke();
  } else {
    const an = mezcla(112, 62, r) * (1 + 0.12 * p.son), al = 20 + a * 74;
    c.save(); c.beginPath(); c.ellipse(bx, by, an, al, 0, 0, Math.PI * 2); c.fillStyle = '#7E1F3B'; c.fill(); c.clip();
    c.fillStyle = '#FF7C93'; c.beginPath(); c.ellipse(bx, by + al * 0.85, an * 0.66, al * 0.62, 0, 0, Math.PI * 2); c.fill(); c.restore();
    c.strokeStyle = luz; c.lineWidth = 18; c.beginPath(); c.ellipse(bx, by, an, al, 0, 0, Math.PI * 2); c.stroke();
  }
};
const parpadeo = (t: number) => {
  let v = 1;
  for (const [cada, fase] of [[3.7, 1.1], [5.3, 3.4]]) { const u = (t + fase) % cada; v = Math.min(v, 1 - loma(u, 0, 0.17)); }
  return v;
};

// ---------- Brazos: del hombro a la mano con codo calculado ----------
const L1 = 0.7, L2 = 0.7;
const codo = (s: THREE.Vector3, h: THREE.Vector3, polo: THREE.Vector3) => {
  const d = h.clone().sub(s);
  const largo = d.length(), k = lim(largo / (L1 + L2 - 0.02), 1, 1.42), A = L1 * k, B = L2 * k;
  const l = lim(largo, 0.15, A + B - 0.012);
  d.normalize();
  const mano = s.clone().addScaledVector(d, l);
  const a = (A * A - B * B + l * l) / (2 * l), q = Math.sqrt(Math.max(0, A * A - a * a));
  const n = polo.clone().addScaledVector(d, -polo.dot(d)).normalize();
  return { e: s.clone().addScaledVector(d, a).addScaledVector(n, q), mano };
};
const Brazo: React.FC<{ s: THREE.Vector3; h: THREE.Vector3; polo: THREE.Vector3; col: Colores; dedo: number; lado: number; children?: React.ReactNode }> = ({ s, h, polo, col, dedo, lado, children }) => {
  const { e, mano } = codo(s, h, polo);
  const a = tramo(s, e), b = tramo(e, mano);
  return (
    <group>
      <Bola r={0.225} c={col.junta} position={s} />
      <Capsula r={0.125} l={0.46} c={col.piel} position={a.position} quaternion={a.quaternion} scale={[1, a.l / 0.7, 1]} />
      <Bola r={0.165} c={col.junta} position={e} />
      <Capsula r={0.118} l={0.42} c={col.piel} position={b.position} quaternion={b.quaternion} scale={[1, b.l / 0.7, 1]} />
      <group position={mano} quaternion={b.quaternion}>
        <Bola r={0.205} c={col.fuerte} />
        {[-0.75, 0, 0.75].map((w, i) => {
          const solo = i === 1 ? 1 + dedo * 0.75 : 1 - dedo * 0.75;
          return <group key={i} rotation={[0, 0, w * (lado > 0 ? 1 : -1)]}><Capsula r={0.066} l={0.15} c={col.fuerte} position={[0, 0.17 + 0.09 * solo, 0]} scale={[1, Math.max(0.2, solo), 1]} /></group>;
        })}
      </group>
      {children && <group position={mano}>{children}</group>}
    </group>
  );
};

// ---------- Taza ----------
const PERFIL = [[0, 0], [0.2, 0], [0.27, 0.05], [0.33, 0.2], [0.35, 0.42], [0.31, 0.42], [0.29, 0.22], [0.2, 0.09], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y));
const geoTaza = new THREE.LatheGeometry(PERFIL, 32);
export const Taza: React.FC<{ k?: number; c?: string; t?: number; vapor?: boolean; plato?: boolean } & Record<string, unknown>> = ({ k = 1, c = C.coral, t = 0, vapor = true, plato, ...p }) => (
  <group scale={k} {...p}>
    <mesh geometry={geoTaza} material={mat(c, { doble: true, brillo: 0.58 })} castShadow receiveShadow />
    <Cil a={0.305} h={0.02} c={C.cafe} position={[0, 0.35, 0]} />
    <Aro r={0.125} g={0.038} c={c} position={[0.4, 0.23, 0]} scale={[0.95, 1.1, 1]} />
    {plato && <Cil a={0.52} b={0.36} h={0.06} c={C.espuma} position={[0, -0.02, 0]} />}
    {vapor && [0, 1, 2].map((i) => {
      const u = (t * 0.55 + i / 3) % 1;
      return <Bola key={i} r={0.1} n={12} c="#FFFFFF" m={{ luz: true, op: 0.5 }} position={[0.09 * Math.sin(u * 7 + i * 2), 0.5 + u * 0.75, 0]} scale={(0.55 + u * 1.15) * Math.sin(Math.PI * u)} />;
    })}
  </group>
);

// ---------- Accesorios ----------
/** Ala vaquera: los lados se levantan y el frente baja un poco. */
const alaVaquera = (v: THREE.Vector3) => { v.y += 0.4 * Math.min(1.3, Math.abs(v.x) / 1.42) ** 2.6 - 0.15 * (Math.abs(v.z) / 1.42) ** 2; };
/** Copa vaquera: hundida al centro y pellizcada al frente. */
const copaVaquera = (v: THREE.Vector3) => { if (v.y > 0.42) v.y -= 0.17 * Math.exp(-((v.x / 0.2) ** 2)) * lim((v.y - 0.42) / 0.22); if (v.z > 0) v.x *= 1 - 0.24 * lim(v.z / 0.62) * lim((v.y - 0.15) / 0.5); };
/** En la cabeza (origen = parte alta de la cabeza). Quitan la tacita. */
const Sombrero: React.FC<{ tipo: string; t: number }> = ({ tipo, t }) => {
  switch (tipo) {
    case 'navidad': return <group rotation={[0, 0, -0.08]}><Aro r={0.72} g={0.17} c="#FFFFFF" rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} m={{ brillo: 0.1 }} /><Cono r={0.74} h={1.05} c="#E23B3B" position={[0, 0.5, 0]} rotation={[0, 0, -0.16]} /><Capsula r={0.13} l={0.42} c="#E23B3B" position={[0.32, 0.94, 0]} rotation={[0, 0, -1.15]} /><Bola r={0.2} c="#FFFFFF" position={[0.62, 0.72 + 0.03 * Math.sin(t * 6), 0]} /></group>;
    case 'casco': return <group position={[0, -0.04, 0]}><Torno nombre="domo" perfil={[[1.0, 0], [0.985, 0.16], [0.9, 0.42], [0.7, 0.66], [0.4, 0.8], [0, 0.84]]} c={C.amarillo} m={{ brillo: 0.62 }} scale={[1, 1, 0.94]} /><Torno nombre="visera" perfil={[[0.9, -0.04], [1.1, -0.03], [1.22, -0.01], [1.2, 0.03], [1.08, 0.05], [0.9, 0.02]]} c={C.amarillo} m={{ brillo: 0.62 }} position={[0, 0.02, 0.1]} scale={[1, 1, 1.02]} />{[-0.3, 0, 0.3].map((x) => <Aro key={x} r={x ? 0.86 : 0.9} g={x ? 0.055 : 0.08} arco={Math.PI} c="#FFB300" m={{ brillo: 0.62 }} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1.02, x ? 0.9 : 0.93, 1]} />)}</group>;
    case 'detective': return <group rotation={[0.04, 0, 0.05]}><Cil a={1.16} b={1.22} h={0.08} c="#8A5A3B" /><Cil a={0.66} b={0.8} h={0.62} c="#8A5A3B" position={[0, 0.32, 0]} /><Cil a={0.815} b={0.825} h={0.16} c={C.tinta} position={[0, 0.12, 0]} /><Bola r={0.66} c="#8A5A3B" position={[0, 0.6, 0]} scale={[1, 0.26, 1]} /></group>;
    case 'vaquero': return <group rotation={[0.05, 0, -0.06]}><Torno nombre="ala-vaquera" perfil={[[0.55, -0.02], [0.95, -0.02], [1.38, -0.01], [1.44, 0.015], [1.38, 0.04], [0.95, 0.04], [0.55, 0.04]]} dobla={alaVaquera} c="#B9773F" m={{ brillo: 0.25 }} position={[0, 0.04, 0]} scale={[1.06, 1, 0.9]} /><Torno nombre="copa-vaquera" perfil={[[0.72, 0], [0.69, 0.25], [0.63, 0.55], [0.55, 0.76], [0.36, 0.84], [0, 0.85]]} dobla={copaVaquera} c="#B9773F" m={{ brillo: 0.25 }} position={[0, 0.03, 0]} /><Torno nombre="cinta-vaquera" perfil={[[0.735, 0], [0.735, 0.08], [0.72, 0.16]]} dobla={copaVaquera} c="#5A3220" position={[0, 0.05, 0]} /></group>;
    case 'birrete': return <group><Cil a={0.76} b={0.82} h={0.34} c={C.tinta} position={[0, 0.06, 0]} /><Caja t={[1.9, 0.09, 1.9]} r={0.04} c={C.tinta} position={[0, 0.28, 0]} rotation={[0, Math.PI / 4, 0]} /><Bola r={0.08} c={C.amarillo} position={[0, 0.35, 0]} /><Capsula r={0.03} l={0.62} c={C.amarillo} position={[0.92, 0.02, 0.42]} rotation={[0, 0, 0.1 * Math.sin(t * 4)]} /></group>;
    case 'corona': return <group><Torno nombre="corona" perfil={[[0.62, -0.08], [0.69, -0.06], [0.72, 0.02], [0.725, 0.1], [0.72, 0.18], [0.69, 0.25], [0.62, 0.27]]} c={DORADO} m={ORO} />{[-0.05, 0.25].map((y) => <Aro key={y} r={0.7} g={0.04} c={DORADO} m={ORO} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} />)}{/* abombada y con orillas: un cilindro liso reflejaba el piso y se veía café */}{[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2 + 0.52; return <group key={i} position={[Math.sin(a) * 0.62, 0.42, Math.cos(a) * 0.62]}><Cono r={0.17} h={0.4} n={4} c={DORADO} m={ORO} /><Bola r={0.08} n={12} c={C.coral} position={[0, 0.24, 0]} /></group>; })}</group>;
    case 'chef': return <group><Cil a={0.7} b={0.66} h={0.44} c="#FFFFFF" position={[0, 0.14, 0]} /><Bola r={0.46} c="#FFFFFF" position={[-0.4, 0.58, 0]} /><Bola r={0.46} c="#FFFFFF" position={[0.4, 0.58, 0]} /><Bola r={0.54} c="#FFFFFF" position={[0, 0.7, 0.1]} /></group>;
    case 'fiesta': return <group rotation={[0, 0, 0.12]}><Cono r={0.5} h={1.05} c={C.morado} position={[0, 0.46, 0]} /><Bola r={0.16} c={C.amarillo} position={[0, 1.02, 0]} />{[0.2, 0.5].map((y, i) => <Aro key={i} r={0.42 - y * 0.42} g={0.045} c={C.amarillo} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} />)}</group>;
    case 'velo': return <group><Aro r={0.6} g={0.09} c="#FFFFFF" rotation={[Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} />{[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * Math.PI * 2; return <Bola key={i} r={0.14} n={12} c={i % 2 ? C.rosa : '#FFFFFF'} position={[Math.sin(a) * 0.6, 0.06, Math.cos(a) * 0.6]} />; })}<Caja t={[1.9, 1.9, 0.05]} r={0.02} c="#FFFFFF" m={{ op: 0.55 }} position={[0, -0.95, -0.82]} /></group>;
    case 'copa': return <group><Cil a={0.98} h={0.07} c={C.tinta} position={[0, 0, 0]} /><Cil a={0.62} b={0.58} h={0.85} c={C.tinta} position={[0, 0.44, 0]} /><Cil a={0.605} b={0.6} h={0.15} c={C.coral} position={[0, 0.14, 0]} /></group>;
    case 'astronauta': return <group><Bola r={1.5} n={36} c="#CFEFFF" m={{ op: 0.22, brillo: 0.9 }} position={[0, -0.78, 0]} /><Aro r={1.02} g={0.16} c="#FFFFFF" position={[0, -1.86, 0]} rotation={[Math.PI / 2, 0, 0]} /></group>;
    default: return null;
  }
};
/** En la cara o el cuello; conviven con la tacita. */
const EnCara: React.FC<{ tipo: string }> = ({ tipo }) => {
  if (tipo === 'lentes') return <group position={[0, 0.8, 0.82]}>{[-1, 1].map((l) => <Caja key={l} t={[0.72, 0.44, 0.09]} r={0.16} c="#101524" m={{ brillo: 0.85 }} position={[l * 0.4, 0, 0]} />)}<Caja t={[1.9, 0.09, 0.07]} r={0.03} c="#101524" position={[0, 0.16, 0]} /></group>;
  if (tipo === 'audifonos') return <group><Aro r={1.12} g={0.075} arco={Math.PI} c={C.tinta} position={[0, 0.86, 0]} />{[-1, 1].map((l) => <Cil key={l} a={0.36} h={0.24} c={C.coral} position={[l * 1.12, 0.78, 0]} rotation={[0, 0, Math.PI / 2]} />)}</group>;
  return null;
};
const EnCuello: React.FC<{ tipo: string; t: number }> = ({ tipo, t }) => {
  if (tipo === 'monio') return <group position={[0, 1.72, 0.62]}>{[-1, 1].map((l) => <Cono key={l} r={0.2} h={0.36} n={20} c={C.tinta} position={[l * 0.18, 0, 0]} rotation={[0, 0, l * Math.PI / 2]} scale={[1, 1, 0.6]} />)}<Bola r={0.09} c={C.coral} /></group>;
  if (tipo === 'bufanda') return <group><Aro r={0.52} g={0.17} c="#E23B3B" position={[0, 1.92, 0]} rotation={[Math.PI / 2, 0, 0]} /><Caja t={[0.3, 0.8, 0.13]} r={0.05} c="#E23B3B" position={[0.34, 1.55, 0.6]} rotation={[0.08 * Math.sin(t * 3), 0, 0.12]} /></group>;
  if (tipo === 'capa') return <group position={[0, 1.95, -0.52]} rotation={[0.22 + 0.06 * Math.sin(t * 5), 0, 0]}><Caja t={[1.7, 1.75, 0.06]} r={0.03} c="#E23B3B" position={[0, -0.86, 0]} /></group>;
  if (tipo === 'corbata') return <group position={[0, 1.72, 0.62]}><Caja t={[0.17, 0.15, 0.1]} r={0.04} c={C.coral} /><Caja t={[0.2, 0.3, 0.07]} r={0.05} c={C.coral} position={[0, -0.18, 0.01]} /></group>;
  return null;
};
const EN_CABEZA = new Set(['navidad', 'casco', 'detective', 'vaquero', 'birrete', 'corona', 'chef', 'fiesta', 'velo', 'copa', 'astronauta']);
export const ACCESORIOS = [...EN_CABEZA, 'lentes', 'audifonos', 'monio', 'bufanda', 'capa', 'corbata'];

/** Lupa para detectives. */
const Lupa: React.FC = () => (
  <group rotation={[0, 0, 0.5]}><Capsula r={0.07} l={0.42} c={C.cafe} position={[0, -0.1, 0]} /><Aro r={0.4} g={0.07} c={C.amarillo} m={{ metal: 0.3, brillo: 0.7 }} position={[0, 0.62, 0]} /><Cil a={0.38} h={0.03} c="#CFF4FF" m={{ op: 0.4, brillo: 0.9 }} position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} /></group>
);

// ---------- Robot ----------
export interface PropsRobot {
  t: number; senales: Senal[]; boca?: Boca[]; fps?: number; colores?: Partial<Colores>; accesorios?: string[];
  conTaza?: boolean; ojos?: string; entrada?: 'cae' | 'sube' | 'lado' | 'brinca' | 'ninguna'; pecho?: 'voz' | 'corazon' | 'alerta' | 'cafe'; sencillo?: boolean;
}
export const Robot: React.FC<PropsRobot> = ({ t, senales, boca, fps = 30, colores, accesorios = [], conTaza, ojos, entrada = 'ninguna', pecho = 'voz', sencillo }) => {
  const col = { ...DE_CASA, ...colores };
  const f = Math.max(0, Math.round(t * fps));
  const b: Boca = boca?.[Math.min(f, boca.length - 1)] ?? [0, 0];
  const p = poseEn(t, senales, b[0]);
  const antes = poseEn(t - 0.09, senales, b[0]); // lo que cuelga llega tarde
  const { g } = gestoEn(t, senales);
  const cambio = senales.reduce((m, x) => (x.en <= t && GESTOS[x.que] ? Math.min(m, t - x.en) : m), 9);
  const abre = Math.min(parpadeo(t), 1 - 0.95 * loma(cambio, 0, 0.16)); // parpadea al cambiar de expresión
  const tipo = ojos ?? GESTOS[g].ojos;

  // Entrada en escena
  let dy = 0, dx = 0, apl = 1;
  if (entrada === 'cae') { const k = lim(t / 0.36); dy = 7.5 * (1 - k * k); apl = 1 - 0.26 * loma(t, 0.36, 0.56) + 0.09 * loma(t, 0.56, 0.78); }
  if (entrada === 'sube') { const k = suave(t, -0.3, 0.24); dy = -3.4 * (1 - k); apl = 1 + 0.12 * loma(t, 0.14, 0.46); }
  if (entrada === 'brinca') { const k = loma(t, 0.04, 0.4); dy = 0.5 * k; apl = 1 + 0.1 * k - 0.12 * loma(t, 0.38, 0.6); }
  if (entrada === 'lado') dx = -5.2 * (1 - suave(t, 0, 0.62));
  const est = p.est * apl, an = 1 / Math.sqrt(est), LISO = sencillo ? undefined : { brillo: 0.5 }; // los robotitos se ven chicos: no hace falta que brillen

  const kc = sencillo ? 0.5 : 1, cara = useLienzo(1024 * kc, 676 * kc, (c) => { c.scale(kc, kc); pintaCara(c, 1024, 676, tipo, abre, p, b, col.luz, t); }, [f, tipo]);
  const panel = useLienzo(256, 176, (c, w, h) => {
    c.fillStyle = C.pantalla; c.fillRect(0, 0, w, h); c.fillStyle = col.luz;
    if (pecho === 'corazon' || g === 'corazon') { const k = 92 + 14 * Math.sin(t * 9); c.save(); c.translate(w / 2, h / 2 + 4); c.scale(k * 1.35, -k * 1.35); c.beginPath(); c.moveTo(0, 0.3); c.bezierCurveTo(0, 0.62, -0.5, 0.72, -0.5, 0.3); c.bezierCurveTo(-0.5, 0, -0.2, -0.2, 0, -0.5); c.bezierCurveTo(0.2, -0.2, 0.5, 0, 0.5, 0.3); c.bezierCurveTo(0.5, 0.72, 0, 0.62, 0, 0.3); c.fillStyle = '#FF6F91'; c.fill(); c.restore(); }
    else if (pecho === 'alerta') { c.fillStyle = Math.floor(t * 5) % 2 ? '#FF5C5C' : '#7A2230'; c.font = '800 150px Bricolage'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', w / 2, h / 2 + 8); }
    else for (let i = 0; i < 5; i++) { const a = 24 + (b[0] * 84 + 14) * Math.abs(Math.sin(t * (7 + i * 1.7) + i * 1.9)); c.beginPath(); c.roundRect(32 + i * 40, h / 2 - a / 2, 30, a, 9); c.fill(); }
  }, [f, pecho, g]);

  const hI = new THREE.Vector3(-0.88, 1.68, 0), hD = new THREE.Vector3(0.88, 1.68, 0);
  const pies: [number, number, number][] = [[-0.4 , 0.17 + p.pIy, 0.1 + p.pIz], [0.4, 0.17 + p.pDy, 0.1 + p.pDz]];
  const sombrero = accesorios.find((a) => EN_CABEZA.has(a));
  const traeLupa = g === 'lupa', conMano = traeLupa || conTaza || g === 'cafe';
  const vuelo = Math.max(0, p.y + dy);
  return (
    <group position={[p.x + dx, p.y + dy, p.z]} rotation={[0, p.giro, 0]}>
      <group scale={[an, est, an]}>
        {pies.map((q, i) => {
          const cad = new THREE.Vector3(q[0] * 0.95, 0.72, 0), tob = new THREE.Vector3(q[0], q[1] + 0.06, q[2] - 0.06), r = tramo(tob, cad);
          return (
            <group key={i}>
              <Cil a={0.165} h={r.l} c={C.gris} position={r.position} quaternion={r.quaternion} />
              <Caja t={[0.54, 0.34, 0.76]} r={0.15} c={col.fuerte} m={LISO} position={q} rotation={[vuelo > 0.1 ? 0.3 : 0, 0, 0]} />
            </group>
          );
        })}
        <group position={[0, 0.6, 0]} rotation={[p.ade, 0, p.lad]}>
          <group position={[0, -0.6, 0]}>
            <Caja t={[1.6, 1.5, 1.16]} r={0.44} c={col.piel} m={LISO} position={[0, 1.28, 0]} />
            <Cil a={0.52} b={0.68} h={0.2} c={col.fuerte} position={[0, 2.02, 0]} />
            <Caja t={[0.86, 0.6, 0.1]} r={0.045} c={C.pantalla} position={[0, 1.22, 0.56]} />
            {!sencillo && <Pantalla t={[0.76, 0.5]} tex={panel} position={[0, 1.22, 0.616]} />}
            {accesorios.map((a) => <EnCuello key={a} tipo={a} t={t} />)}
            <Brazo s={hI} h={new THREE.Vector3(p.Ix, p.Iy, p.Iz)} polo={new THREE.Vector3(p.Ipx, p.Ipy, p.Ipz)} col={col} dedo={p.dedoI} lado={-1} />
            <Brazo s={hD} h={new THREE.Vector3(p.Dx, p.Dy, p.Dz)} polo={new THREE.Vector3(p.Dpx, p.Dpy, p.Dpz)} col={col} dedo={conMano ? 0 : p.dedoD} lado={1}>
              {traeLupa ? <Lupa /> : conMano ? <Taza k={1.25} t={t} c={C.blanco} vapor={p.toma < 0.3} position={[-0.3, -0.18, 0.12]} rotation={[-0.75 * suave(p.toma, 0.5, 1), Math.PI, 0]} /> : null}
            </Brazo>
            {/* Cabeza */}
            <group position={[0, 2.1 + p.ch, 0]} rotation={[p.cx, p.cy, p.cz]}>
              <Caja t={[2.08, 1.62, 1.42]} r={0.56} c={col.piel} m={LISO} position={[0, 0.84, 0]} />
              <Caja t={[1.76, 1.2, 0.14]} r={0.066} c={C.pantalla} position={[0, 0.84, 0.68]} m={{ brillo: 0.75 }} />
              <Pantalla t={[1.64, 1.083]} tex={cara} position={[0, 0.84, 0.757]} />
              {[-1, 1].map((l) => (
                <group key={l} position={[l * 1.08, 0.84, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <Cil a={0.33} h={0.24} c={col.junta} m={LISO} /><Cil a={0.21} h={0.34} c={C.blanco} m={LISO} />
                </group>
              ))}
              {accesorios.map((a) => <EnCara key={a} tipo={a} />)}
              {sombrero ? <group position={[0, 1.62, 0]}><Sombrero tipo={sombrero} t={t} /></group> : (
                <group position={[0, 1.62, 0]} rotation={[(antes.cx - p.cx) * 2.2, 0, (antes.cz - p.cz) * 2.4 + (antes.lad - p.lad) * 2]}>
                  <Cil a={0.06} h={0.3} c={C.gris} position={[0, 0.12, 0]} />
                  <Taza k={0.92} t={t} c={col.fuerte} plato vapor={!sencillo} position={[0, 0.3, 0]} rotation={[0, -0.5, 0]} />
                </group>
              )}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

/** Robot chiquito de otro color (agentes de IA, novios, ayudantes). */
export const Robotito: React.FC<{ t: number; gesto?: string; color?: number; accesorios?: string[]; k?: number; ojos?: string } & Record<string, unknown>> = ({ t, gesto = 'explica', color = 0, accesorios, k = 0.42, ojos, ...p }) => {
  const juegos: Colores[] = [
    { piel: '#D9E8FF', fuerte: C.azul, junta: C.tinta, luz: '#BFD4FF' }, { piel: '#FFE0EA', fuerte: '#FF6F91', junta: '#B83E63', luz: '#FFC2D3' },
    { piel: '#E2F7E6', fuerte: '#2FA866', junta: '#1D6B45', luz: '#B8FFD0' }, { piel: '#EFE3FF', fuerte: C.morado, junta: '#4C2A9A', luz: '#DCC6FF' },
  ];
  return <Detalle.Provider value={0.6}><group scale={k} {...p}><Robot t={t} senales={[{ que: gesto, en: -2 }]} colores={juegos[color % 4]} accesorios={accesorios} ojos={ojos} sencillo /></group></Detalle.Provider>;
};

/** Corazones, estrellas o rayos 3D que suben flotando. */
export const Flotan: React.FC<{ t: number; que?: 'corazon' | 'estrella'; n?: number; ancho?: number; dur?: number } & Record<string, unknown>> = ({ t, que = 'corazon', n = 7, ancho = 2.4, dur = 99, ...p }) => (
  <group {...p}>
    {t > 0 && t < dur && Array.from({ length: n }).map((_, i) => {
      const u = (t * 0.42 + i / n) % 1, x = (((i * 0.618) % 1) - 0.5) * ancho;
      const k = Math.sin(Math.PI * u) * (0.42 + ((i * 0.37) % 0.4)) * lim(t * 3) * lim((dur - t) * 2);
      return <Extrusion key={i} nombre={que} forma={que === 'corazon' ? formaCorazon : formaEstrella()} g={0.16} c={que === 'corazon' ? ['#FF5C7A', C.rosa, C.coral][i % 3] : C.amarillo} position={[x + 0.18 * Math.sin(u * 8 + i), u * 3.2, 0]} rotation={[0, Math.sin(t * 2 + i) * 0.6, 0.2 * Math.sin(t * 3 + i)]} scale={k} />;
    })}
  </group>
);
export { Roca };
