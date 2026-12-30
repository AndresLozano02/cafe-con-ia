// Escenarios 3D estilo maqueta. Cada mundo crece como libro desplegable al empezar la escena (t = segundos de la escena).
import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { C } from '../tema';
import { lim, res } from '../movimiento';
import { Aro, Bola, Caja, Capsula, Cil, Cono, Roca, geo, mat, redondo, useLienzo } from './base';
import { Taza } from './Robot';

type P3 = [number, number, number];
const az = (s: string, a = 0, b = 1) => a + random(s) * (b - a);
const s = Math.sin;

/** Aparece creciendo desde el piso con rebote. */
export const Crece: React.FC<{ t: number; d?: number; children: React.ReactNode } & Record<string, unknown>> = ({ t, d = 0, children, ...p }) => {
  const k = Math.max(0.001, res(t - d, 12, 0.55));
  return <group {...p}><group scale={[lim(k, 0.001, 1.04), k, lim(k, 0.001, 1.04)]}>{children}</group></group>;
};
/** Muchas copias de una pieza chica (estrellas, nieve, confeti) en una sola llamada de dibujo. */
export const Enjambre: React.FC<{ n: number; g: THREE.BufferGeometry; m: THREE.Material; f: (i: number, o: THREE.Object3D) => void; color?: (i: number) => string; sombra?: boolean }> = ({ n, g, m, f, color, sombra }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), k = new THREE.Color();
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      f(i, o); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix);
      if (color) ref.current!.setColorAt(i, k.set(color(i)));
    }
    ref.current!.instanceMatrix.needsUpdate = true;
    if (color) ref.current!.instanceColor!.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[g, m, n]} frustumCulled={false} castShadow={sombra} />;
};

const Suelo: React.FC<{ c: string }> = ({ c }) => <Cil a={90} h={0.2} n={48} c={c} m={{ poli: true }} position={[0, -0.1, -20]} sinSombra />;
const Nube: React.FC<{ p: P3; k?: number; t: number; v?: number; c?: string }> = ({ p, k = 1, t, v = 0.25, c = '#FFFFFF' }) => (
  <group position={[p[0] + t * v, p[1] + 0.12 * s(t * 0.8 + p[0]), p[2]]} scale={k}>
    {([[0, 0, 0, 1], [1, -0.1, 0.1, 0.75], [-1.05, -0.12, 0, 0.7], [0.4, 0.5, -0.1, 0.7], [-0.45, 0.35, 0.1, 0.62]] as const).map(([x, y, z, r], i) => <Bola key={i} r={r} n={32} c={c} m={{ emite: 0.36 }} position={[x, y, z]} sinSombra />)}
  </group>
);
const Montana: React.FC<{ p: P3; r: number; h: number; c: string; nieve?: string; giro?: number }> = ({ p, r, h, c, nieve, giro = 0 }) => (
  <group position={p} rotation={[0, giro, 0]}>
    <Cono r={r} h={h} n={6} c={c} m={{ poli: true }} position={[0, h / 2, 0]} sinSombra />
    {nieve && <Cono r={r * 0.31} h={h * 0.3} n={6} c={nieve} m={{ poli: true }} position={[0, h * 0.855, 0]} sinSombra />}
  </group>
);
const Arbol: React.FC<{ t: number; i: number; verde?: string }> = ({ t, i, verde = '#3E9B4F' }) => (
  <group rotation={[0, i * 1.3, 0.025 * s(t * 1.4 + i)]}>
    <Cil a={0.13} b={0.2} h={1.3} n={8} c="#8A5532" m={{ poli: true }} position={[0, 0.65, 0]} />
    <Roca r={0.92} c={verde} position={[0, 1.85, 0]} /><Roca r={0.62} c="#4CAF5D" position={[0.48, 2.5, 0.12]} /><Roca r={0.55} c="#358A46" position={[-0.55, 2.3, 0.1]} />
  </group>
);
const Pino: React.FC<{ t: number; i: number }> = ({ t, i }) => (
  <group rotation={[0, i, 0.015 * s(t * 1.2 + i)]}>
    <Cil a={0.14} b={0.18} h={0.7} n={8} c="#7A4B2D" m={{ poli: true }} position={[0, 0.35, 0]} />
    {[[1.0, 1.25, 1.15], [0.78, 1.1, 1.95], [0.52, 0.95, 2.65]].map(([r, h, y], j) => (
      <group key={j}><Cono r={r} h={h} n={8} c="#2F7D5B" m={{ poli: true }} position={[0, y, 0]} /><Cono r={r * 0.66} h={h * 0.62} n={8} c="#FFFFFF" m={{ poli: true }} position={[0, y + h * 0.215, 0]} /></group>
    ))}
  </group>
);

const Pradera: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Suelo c="#93D36C" />
    <Montana p={[-9, 0, -40]} r={11} h={15.5} c="#8FB3CF" nieve="#F5FAFF" giro={0.4} /><Montana p={[8.5, 0, -42]} r={12} h={18} c="#7FA6C6" nieve="#F5FAFF" giro={0.9} />
    <Montana p={[-2, 0, -36]} r={9} h={9} c="#6E9FB0" giro={0.2} /><Montana p={[14, 0, -34]} r={9} h={10} c="#6BA58B" giro={0.7} /><Montana p={[-15, 0, -33]} r={9} h={9} c="#6BA58B" giro={0.1} />
    {([[-8, -20, 6.5, '#7CC45C'], [7, -22, 8, '#74BC56'], [0, -26, 9, '#69B150']] as const).map(([x, z, r, c], i) => <Bola key={i} r={r} c={c} position={[x, -r * 0.72, z]} sinSombra />)}
    {([[-3.7, -3.4, 0.92], [3.95, -4.4, 1.05], [-5.6, -8, 1.2], [5.9, -9.5, 1.25], [-3.1, -11.5, 1.05], [2.9, -13, 1.1], [-7.6, -14, 1.5], [8.4, -15, 1.4]] as const).map(([x, z, k], i) => <Crece key={i} t={t} d={0.1 + i * 0.05} position={[x, 0, z]} scale={k}><Arbol t={t} i={i} /></Crece>)}
    {Array.from({ length: 16 }).map((_, i) => (
      <Crece key={i} t={t} d={0.25 + i * 0.025} position={[az('fx' + i, 1.5, 4.4) * (i % 2 ? 1 : -1), 0, az('fz' + i, -3, 3.4)]} scale={0.75}>
        <Cil a={0.025} h={0.34} n={6} c="#4C9A45" position={[0, 0.17, 0]} /><Roca r={0.11} d={0} c={[C.coral, C.amarillo, '#FFFFFF', C.rosa][i % 4]} position={[0, 0.38, 0]} />
      </Crece>
    ))}
    <Nube p={[-5.5, 10.4, -26]} k={1.1} t={t} /><Nube p={[4.5, 12.2, -28]} k={1.35} t={t} v={0.18} /><Nube p={[0.5, 8.4, -30]} k={0.8} t={t} v={0.3} />
  </group>
);

// ---------- Ciudad de noche ----------
const ventanas = (sem: number, base: string) => (c: CanvasRenderingContext2D, w: number, h: number) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 4; x++) { c.fillStyle = random(`v${sem}${x}${y}`) > 0.5 ? ['#FFD98A', '#F7C766', '#FFE9B8'][(x + y) % 3] : 'rgba(255,255,255,0.08)'; redondo(c, 19 + x * 57, 20 + y * 54, 40, 34, 5); c.fill(); } // pocas y grandes: Instagram convierte los detallitos en manchas
};
const Edificio: React.FC<{ t: P3; tex: THREE.Texture; c: string }> = ({ t: [w, h, d], tex, c }) => (
  <group>
    <mesh geometry={geo(`edif${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d))} position={[0, h / 2, 0]} castShadow receiveShadow><meshLambertMaterial map={tex} emissiveMap={tex} emissive="#FFFFFF" emissiveIntensity={0.55} /></mesh>
    <Caja t={[w * 1.04, 0.18, d * 1.04]} r={0} c={c} m={{ poli: true }} position={[0, h + 0.08, 0]} />
    <Caja t={[w * 0.3, 0.5, d * 0.3]} r={0} c={c} m={{ poli: true }} position={[w * 0.18, h + 0.35, 0]} />
  </group>
);
const Carro: React.FC<{ c: string }> = ({ c }) => (
  <group>
    <Caja t={[1.9, 0.5, 0.95]} r={0.14} c={c} position={[0, 0.46, 0]} /><Caja t={[1.05, 0.46, 0.84]} r={0.14} c="#DDEBFF" position={[-0.08, 0.86, 0]} />
    {[-0.6, 0.6].map((x) => [-0.44, 0.44].map((z) => <Cil key={`${x}${z}`} a={0.22} h={0.14} n={16} c="#1B1B2B" position={[x, 0.24, z]} rotation={[Math.PI / 2, 0, 0]} />))}
    <Bola r={0.09} n={10} c="#FFF3B0" m={{ luz: true }} position={[0.95, 0.48, 0.28]} /><Bola r={0.09} n={10} c="#FF4D4D" m={{ luz: true }} position={[-0.95, 0.48, 0.28]} />
  </group>
);
const Ciudad: React.FC<{ t: number }> = ({ t }) => {
  const a = useLienzo(256, 512, ventanas(1, '#3D3A7C'), []), b = useLienzo(256, 512, ventanas(2, '#54408C'), []), d = useLienzo(256, 512, ventanas(3, '#2E3470'), []);
  const tex = [a, b, d], tec = ['#2C2A5E', '#3F2F70', '#222757'];
  const edif: [number, number, number, number, number][] = [[-4.5, -9, 2.6, 7.4, 2.4], [4.7, -10, 2.8, 8.8, 2.4], [-1.9, -14, 2.6, 6.6, 2.2], [1.7, -15, 2.7, 8.2, 2.4], [-7.6, -15, 3, 10.5, 3], [7.9, -16, 3, 11.4, 3], [-4.6, -21, 3.2, 12.4, 3], [4.4, -22, 3.4, 13.2, 3], [0, -24, 3.2, 10.2, 3]];
  return (
    <group>
      <Suelo c="#4A4284" />
      <Caja t={[80, 0.02, 3.4]} r={0} c="#332E63" m={{ poli: true }} position={[0, 0.01, -5]} sinSombra />
      {Array.from({ length: 13 }).map((_, i) => <Caja key={i} t={[0.9, 0.02, 0.12]} r={0} c="#FFE08A" m={{ luz: true }} position={[-12 + i * 2, 0.03, -5]} />)}
      {edif.map(([x, z, w, h, f], i) => <Crece key={i} t={t} d={0.08 + i * 0.045} position={[x, 0, z]}><Edificio t={[w, h, f]} tex={tex[i % 3]} c={tec[i % 3]} /></Crece>)}
      <Bola r={1.5} c="#FFF6D8" m={{ luz: true }} position={[4.6, 15.4, -40]} />
      <Enjambre n={34} g={geo('est', () => new THREE.OctahedronGeometry(0.11))} m={mat('#FFFFFF', { luz: true })} f={(i, o) => { o.position.set(az('ex' + i, -13, 13), az('ey' + i, 9, 21), -42); o.scale.setScalar(0.7 + 0.5 * Math.abs(s(t * 1.1 + i))); }} />
      <group position={[((t * 4.4 + 7) % 26) - 13, 0, -5.7]}><Carro c={C.coral} /></group>
      <group position={[13 - ((t * 3.5 + 11) % 26), 0, -4.3]} rotation={[0, Math.PI, 0]}><Carro c={C.turquesa} /></group>
      {[-3.6, 3.7].map((x, i) => (
        <Crece key={x} t={t} d={0.3 + i * 0.08} position={[x, 0, -2.6]}>
          <Cil a={0.07} b={0.1} h={3.3} n={10} c="#25214D" position={[0, 1.65, 0]} /><Capsula r={0.06} l={0.7} c="#25214D" position={[x < 0 ? 0.35 : -0.35, 3.3, 0]} rotation={[0, 0, Math.PI / 2]} />
          <Bola r={0.2} n={14} c="#FFE9A8" m={{ luz: true }} position={[x < 0 ? 0.72 : -0.72, 3.22, 0]} /><Bola r={0.46} n={14} c="#FFE9A8" m={{ luz: true, op: 0.22 }} position={[x < 0 ? 0.72 : -0.72, 3.22, 0]} />
        </Crece>
      ))}
    </group>
  );
};

// ---------- Desierto ----------
const Cactus: React.FC = () => (
  <group>
    <Capsula r={0.26} l={1.7} c="#4F9E62" position={[0, 1.05, 0]} /><Capsula r={0.16} l={0.36} c="#4F9E62" position={[0.46, 1.1, 0]} rotation={[0, 0, Math.PI / 2]} /><Capsula r={0.16} l={0.6} c="#4F9E62" position={[0.72, 1.45, 0]} />
    <Capsula r={0.14} l={0.3} c="#4F9E62" position={[-0.42, 0.85, 0]} rotation={[0, 0, Math.PI / 2]} /><Capsula r={0.14} l={0.4} c="#4F9E62" position={[-0.64, 1.1, 0]} /><Roca r={0.15} d={0} c="#FF6FA3" position={[0, 2.22, 0]} />
  </group>
);
const Meseta: React.FC<{ k?: number }> = ({ k = 1 }) => (
  <group scale={k}><Cil a={2.5} b={3.3} h={2.4} n={9} c="#D8703F" m={{ poli: true }} position={[0, 1.2, 0]} sinSombra /><Cil a={2.0} b={2.35} h={1.7} n={9} c="#E98A50" m={{ poli: true }} position={[0, 3.2, 0]} sinSombra /><Cil a={1.8} b={1.95} h={0.7} n={9} c="#C75B33" m={{ poli: true }} position={[0, 4.35, 0]} sinSombra /></group>
);
const Rodadora: React.FC<{ t: number; v?: number; fase?: number; z?: number }> = ({ t, v = 2.6, fase = 0, z = 1.6 }) => {
  const x = ((t * v + fase) % 14) - 7;
  return <group position={[x, 0.46 + 0.34 * Math.abs(s(t * 4 + fase)), z]} rotation={[0, 0, -x * 2]}>{[0, 1, 2, 3, 4, 5].map((i) => <Aro key={i} r={0.4 - (i % 3) * 0.06} g={0.026} n={20} c={i % 2 ? '#A9713C' : '#C08A4E'} rotation={[i * 1.1, i * 0.7, i]} />)}</group>;
};
const Desierto: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Suelo c="#F2C27C" />
    <Bola r={3.4} c="#FFF1C4" m={{ luz: true }} position={[-4.5, 9.4, -50]} />
    <group position={[-9, 0, -32]}><Meseta k={1.5} /></group><group position={[9.5, 0, -36]}><Meseta k={2} /></group><group position={[1.5, 0, -42]}><Meseta k={1.45} /></group>
    {([[-7, -17, 6.5, '#EDB66B'], [6.5, -19, 8, '#E7AD61'], [-1, -24, 9, '#DFA257']] as const).map(([x, z, r, c], i) => <Bola key={i} r={r} c={c} position={[x, -r * 0.8, z]} sinSombra />)}
    {([[-3.5, -3.2, 1], [4.0, -5.2, 1.25], [-5.8, -9, 1.35], [3.1, -12, 1.1], [7, -13, 1.6]] as const).map(([x, z, k], i) => <Crece key={i} t={t} d={0.1 + i * 0.07} position={[x, 0, z]} scale={k} rotation={[0, i * 1.7, 0]}><Cactus /></Crece>)}
    {Array.from({ length: 11 }).map((_, i) => <Crece key={i} t={t} d={0.2 + i * 0.03} position={[az('rx' + i, 1.7, 5) * (i % 2 ? 1 : -1), 0.05, az('rz' + i, -7, 3)]}><Roca r={az('rr' + i, 0.12, 0.34)} irregular={0.3} semilla={i} c={i % 2 ? '#C98A52' : '#B87745'} /></Crece>)}
    <Rodadora t={t} v={2.4} z={-3.2} />{/* siempre detrás del robot: que nada pase por enfrente mientras explica */}
    <Nube p={[-3, 11.5, -40]} k={1.5} t={t} c="#FFE9D2" /><Nube p={[6, 13.5, -42]} k={1.8} t={t} v={0.18} c="#FFE9D2" />
  </group>
);

// ---------- Cafetería (entrada y despedida) ----------
const Repisa: React.FC<{ y: number }> = ({ y }) => (
  <group position={[0, y, -3.4]}>
    <Caja t={[7.6, 0.13, 0.75]} r={0.03} c="#6B3F27" position={[0, 0, 0]} />
    {Array.from({ length: 9 }).map((_, i) => {
      const x = -3.3 + i * 0.82, k = Math.floor(az(`rep${y}${i}`, 0, 4));
      if (k === 0) return <Taza key={i} k={0.62} vapor={false} c={[C.coral, C.turquesa, C.espuma][i % 3]} position={[x, 0.08, 0]} rotation={[0, i, 0]} />;
      if (k === 1) return <group key={i} position={[x, 0.3, 0]}><Cil a={0.19} h={0.46} c="#F3D9B8" /><Cil a={0.205} h={0.09} c={C.cafe} position={[0, 0.27, 0]} /></group>;
      if (k === 2) return <group key={i} position={[x, 0.24, 0]}><Cil a={0.17} b={0.13} h={0.32} n={10} c={C.coral} /><Roca r={0.27} c="#4CAF6D" position={[0, 0.36, 0]} /></group>;
      return <Caja key={i} t={[0.34, 0.5, 0.26]} r={0.05} c={[C.turquesa, C.amarillo, '#8A5532'][i % 3]} position={[x, 0.32, 0]} />;
    })}
  </group>
);
const Cafeteria: React.FC<{ t: number }> = ({ t }) => {
  return (
    <group>
      <Suelo c="#A9683F" />
      <Caja t={[30, 24, 0.3]} r={0} c="#E8A777" m={{ poli: true }} position={[0, 8, -4]} sinSombra />
      <Caja t={[30, 0.16, 0.2]} r={0} c="#C67E50" m={{ poli: true }} position={[0, 5.0, -3.8]} sinSombra />
      <Repisa y={4.15} /><Repisa y={2.55} />
      {[-3.1, 3.1].map((x) => <group key={x} position={[x, 6.15, -3.7]}><Caja t={[2.1, 1.75, 0.12]} r={0.05} c="#6B3F27" /><Caja t={[1.84, 1.49, 0.13]} r={0.02} c="#9AD7E8" m={{ poli: true, emite: 0.25 }} /><Caja t={[0.09, 1.5, 0.15]} r={0} c="#6B3F27" /><Caja t={[1.85, 0.09, 0.15]} r={0} c="#6B3F27" /></group>)}
      {[-2.35, 2.35].map((x, i) => (
        <group key={x} position={[x, 6.75, -0.6]} rotation={[0, 0, 0.06 * s(t * 1.6 + i)]}><Cil a={0.025} h={5} n={6} c="#3B2417" position={[0, 2.2, 0]} /><Cono r={0.6} h={0.62} c={C.turquesa} position={[0, 0, 0]} /><Bola r={0.23} n={16} c="#FFEFB8" m={{ luz: true }} position={[0, -0.36, 0]} /></group>
      ))}
      {/* Barra */}
      <group position={[0, 0, 1.75]}>
        <Caja t={[11, 1.5, 0.9]} r={0.03} c="#7B4A2E" position={[0, 0.72, 0]} />
        {Array.from({ length: 13 }).map((_, i) => <Caja key={i} t={[0.06, 1.3, 0.05]} r={0} c="#5F3621" position={[-4.8 + i * 0.8, 0.72, 0.46]} />)}
        <Caja t={[11.3, 0.17, 1.25]} r={0.05} c="#F3D9B8" position={[0, 1.52, 0]} />
        <Crece t={t} d={0.3} position={[-1.95, 1.6, 0.05]}><Cil a={0.4} b={0.34} h={0.09} c={C.blanco} position={[0, 0.04, 0]} />{[[0, 0.16, 0], [0.17, 0.14, 0.1], [-0.16, 0.14, 0.08], [0.02, 0.34, 0.04]].map((q, i) => <Cil key={i} a={0.2} h={0.1} n={16} c="#C98645" position={q as P3} rotation={[0.2 * i, 0, 0.12 * i]} />)}</Crece>
      </group>
      <Crece t={t} d={0.2} position={[3.25, 1.6, 1.5]}><group rotation={[0, -0.4, 0]} scale={0.95}>
        <Caja t={[1.5, 1.75, 1.0]} r={0.14} c={C.coral} position={[0, 0.88, 0]} /><Caja t={[1.6, 0.2, 1.1]} r={0.06} c="#3B2417" position={[0, 1.75, 0]} /><Caja t={[1.0, 0.62, 0.1]} r={0.04} c="#3B2417" position={[0, 0.62, 0.5]} /><Cil a={0.1} h={0.36} c={C.gris} position={[0, 1.05, 0.62]} />{[-0.4, 0, 0.4].map((x, i) => <Bola key={i} r={0.075} n={12} c={i === Math.floor(t * 3) % 3 ? C.amarillo : '#FFE6C7'} m={{ luz: true }} position={[x, 1.45, 0.51]} />)}<Taza k={0.6} t={t} c={C.blanco} position={[0, 0.02, 0.72]} />
      </group></Crece>
    </group>
  );
};

// ---------- Espacio ----------
const Espacio: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Bola r={34} n={64} c="#B9B2DE" m={{ poli: true }} position={[0, -34, -6]} />
    {([[-2.6, 1.8, 0.7], [2.9, 0.4, 0.95], [-4.2, -4.5, 1.3], [3.6, -6.5, 1.2], [0.4, -5, 0.8]] as const).map(([x, z, r], i) => <Aro key={i} r={r} g={r * 0.17} c="#9D95C9" position={[x, -(x * x + (z + 6) ** 2) / 68 + 0.02, z]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.55]} />)}
    <Enjambre n={80} g={geo('est', () => new THREE.OctahedronGeometry(0.11))} m={mat('#FFFFFF', { luz: true })} f={(i, o) => { o.position.set(az('sx' + i, -17, 17), az('sy' + i, -2, 24), -46); o.scale.setScalar(az('sk' + i, 0.5, 1.5) * (0.7 + 0.4 * Math.abs(s(t * 1 + i)))); }} />
    <Crece t={t} d={0.1} position={[4.9, 10.6, -30]}><group rotation={[0.35, t * 0.12, 0.25]}><Bola r={2.7} c="#F2A65A" m={{ poli: true }} /><Aro r={4.1} g={0.34} c="#FFD9A0" scale={[1, 1, 0.12]} rotation={[1.35, 0, 0]} /></group></Crece>
    <Crece t={t} d={0.2} position={[-6.2, 7.2, -32]}><group rotation={[0.3, t * 0.2, 0]}><Roca r={2.4} d={3} c="#3E8FD8" />{[0, 1, 2, 3, 4, 5].map((i) => <Roca key={i} r={0.95} d={1} irregular={0.4} semilla={i} c="#57B971" position={[1.75 * Math.cos(i * 1.9), 1.4 * s(i * 2.7), 1.75 * s(i * 1.9)]} />)}</group></Crece>
    <group position={[Math.cos(t * 0.5) * 6, 11.5 + s(t * 0.5) * 1.2, -20]} rotation={[0.3, t * 0.5, 0.4]}><Caja t={[0.7, 0.7, 0.9]} r={0.08} c="#E9EDF5" />{[-1, 1].map((l) => <Caja key={l} t={[1.6, 0.05, 0.7]} r={0} c="#3E6BFF" position={[l * 1.25, 0, 0]} />)}</group>
    {Array.from({ length: 9 }).map((_, i) => <Crece key={i} t={t} d={0.2 + i * 0.03} position={[az('mx' + i, 1.9, 5) * (i % 2 ? 1 : -1), 0, az('mz' + i, -4, 2.5)]}><Roca r={az('mr' + i, 0.14, 0.4)} irregular={0.35} semilla={i} c="#A59DD0" /></Crece>)}
  </group>
);

// ---------- Centro de datos ----------
const Servidores: React.FC<{ t: number }> = ({ t }) => {
  const led = useLienzo(256, 512, (c, w, h) => {
    c.fillStyle = '#14233F'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 13; y++) {
      c.fillStyle = '#1D3258'; redondo(c, 14, 12 + y * 38, w - 28, 30, 6); c.fill();
      for (let x = 0; x < 5; x++) { const on = random(`l${y}${x}${Math.floor(t * 2 + y)}`) > 0.35; c.fillStyle = on ? ['#5BF5B0', '#5BD8FF', '#FFD166'][(x + y) % 3] : '#2B4573'; c.beginPath(); c.arc(36 + x * 22, 27 + y * 38, 7, 0, 7); c.fill(); }
      c.fillStyle = '#2B4573'; c.fillRect(152, 22 + y * 38, 78, 9);
    }
  }, [Math.floor(t * 2)]);
  const torre = (x: number, z: number, giro: number, i: number) => (
    <Crece key={`${x}${z}`} t={t} d={0.05 + i * 0.04} position={[x, 0, z]} rotation={[0, giro, 0]}>
      <Caja t={[1.9, 4.4, 1.5]} r={0.06} c="#1A2C4E" position={[0, 2.2, 0]} />
      <mesh geometry={geo('plano1.7,4.1', () => new THREE.PlaneGeometry(1.7, 4.1))} position={[0, 2.2, 0.76]}><meshBasicMaterial map={led} toneMapped={false} /></mesh>
      <Caja t={[1.9, 0.07, 0.07]} r={0} c="#5BD8FF" m={{ luz: true }} position={[0, 4.46, 0.72]} />
    </Crece>
  );
  return (
    <group>
      <Suelo c="#12345A" />
      {Array.from({ length: 12 }).map((_, i) => <Caja key={i} t={[40, 0.015, 0.04]} r={0} c="#2E7FB8" m={{ luz: true }} position={[0, 0.012, 4 - i * 2]} />)}
      {Array.from({ length: 13 }).map((_, i) => <Caja key={i} t={[0.04, 0.015, 40]} r={0} c="#2E7FB8" m={{ luz: true }} position={[-12 + i * 2, 0.012, -14]} />)}
      {[0, 1, 2, 3, 4].flatMap((k) => [torre(-3.7 - k * 0.1, -2.4 - k * 3.1, 0.95, k * 2), torre(3.7 + k * 0.1, -2.4 - k * 3.1, -0.95, k * 2 + 1)])}
      {[-1.15, 1.15].map((x, i) => torre(x, -17, 0, 10 + i))}
      <Enjambre n={14} g={geo('cubo', () => new THREE.BoxGeometry(0.16, 0.16, 0.16))} m={mat('#7FF0FF', { luz: true, op: 0.75 })} f={(i, o) => { const u = (t * 0.22 + random('c' + i)) % 1; o.position.set(az('cx' + i, -4.5, 4.5), u * 10, az('cz' + i, -12, -3)); o.rotation.set(t + i, t * 1.3 + i, 0); o.scale.setScalar(s(Math.PI * u) * 1.2); }} />
    </group>
  );
};

// ---------- Nieve ----------
const Nieve: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Suelo c="#F1F8FC" />
    <Montana p={[-8, 0, -38]} r={11} h={14} c="#9BBBD3" nieve="#FFFFFF" giro={0.4} /><Montana p={[8, 0, -42]} r={13} h={18} c="#8AAFCB" nieve="#FFFFFF" giro={0.9} /><Montana p={[0, 0, -34]} r={8} h={8} c="#B4CDDF" nieve="#FFFFFF" giro={0.2} />
    {([[-3.8, -3.2, 1], [4.1, -4, 1.15], [-5.9, -8, 1.4], [6, -9, 1.45], [-2.9, -12, 1.2], [3, -13, 1.2], [-8, -14, 1.7], [8.6, -15, 1.7]] as const).map(([x, z, k], i) => <Crece key={i} t={t} d={0.08 + i * 0.05} position={[x, 0, z]} scale={k}><Pino t={t} i={i} /></Crece>)}
    {([[-7, -18, 7], [7, -20, 8.5]] as const).map(([x, z, r], i) => <Bola key={i} r={r} c="#E3F0F7" position={[x, -r * 0.75, z]} sinSombra />)}
    <Enjambre n={64} g={geo('copo', () => new THREE.IcosahedronGeometry(0.07, 1))} m={mat('#FFFFFF', { luz: true })} f={(i, o) => { const u = (t * az('nv' + i, 0.09, 0.17) + random('n' + i)) % 1; o.position.set(az('nx' + i, -6, 6) + 0.4 * s(t * 1.3 + i), 11 * (1 - u), az('nz' + i, -9, -0.9)); o.rotation.set(t * 2 + i, i, 0); }} />
  </group>
);

// ---------- Playa ----------
const Palmera: React.FC<{ t: number; i: number }> = ({ t, i }) => (
  <group rotation={[0, i * 2.1, 0.1 + 0.03 * s(t * 1.3 + i)]}>
    {[0, 1, 2, 3, 4, 5].map((k) => <Cil key={k} a={0.15 - k * 0.008} b={0.19 - k * 0.008} h={0.62} n={8} c={k % 2 ? '#A97142' : '#96613A'} m={{ poli: true }} position={[0.02 * k * k, 0.31 + k * 0.58, 0]} rotation={[0, 0, -0.045 * k]} />)}
    {Array.from({ length: 7 }).map((_, k) => <group key={k} position={[0.6, 3.6, 0]} rotation={[0, (k / 7) * Math.PI * 2, 0]}><group rotation={[0, 0, -0.32 + 0.05 * s(t * 2 + k)]}><Cono r={0.3} h={1.7} n={5} c={k % 2 ? '#3FA35B' : '#4FB96B'} m={{ poli: true }} position={[0.85, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 1, 0.28]} /></group></group>)}
    {[0, 1, 2].map((k) => <Bola key={k} r={0.17} n={12} c="#7B4A2E" position={[0.6 + 0.2 * Math.cos(k * 2.1), 3.42, 0.2 * s(k * 2.1)]} />)}
  </group>
);
const Playa: React.FC<{ t: number }> = ({ t }) => (
  <group>
    <Suelo c="#F7DDA4" />
    {[0, 1, 2].map((i) => <Caja key={i} t={[90, 0.12, 60]} r={0} c={['#7FDCEB', '#45BEDD', '#2AA3CE'][i]} m={{ poli: true }} position={[0, 0.02 + i * 0.05, -37 - i * 3.2 + 0.5 * s(t * 1.3 + i * 1.4)]} sinSombra />)}
    <Caja t={[90, 0.14, 0.34]} r={0.05} c="#FFFFFF" m={{ poli: true, emite: 0.3 }} position={[0, 0.03, -6.9 + 0.5 * s(t * 1.3)]} sinSombra />
    <Bola r={2.6} c="#FFF3B8" m={{ luz: true }} position={[4.5, 9.2, -55]} />
    {([[-3.8, -2.8, 1.05], [4.3, -3.6, 1.2], [-6, -5.4, 1.3]] as const).map(([x, z, k], i) => <Crece key={i} t={t} d={0.1 + i * 0.08} position={[x, 0, z]} scale={k}><Palmera t={t} i={i} /></Crece>)}
    <group position={[((t * 0.35 + 3) % 16) - 8, 0.3 + 0.12 * s(t * 1.6), -24]} rotation={[0, 0, 0.05 * s(t * 1.4)]} scale={1.5}><Caja t={[2, 0.5, 0.8]} r={0.2} c={C.coral} position={[0, 0.2, 0]} /><Cil a={0.05} h={2.6} n={6} c="#8A5532" position={[0, 1.6, 0]} /><Cono r={0.95} h={2.1} n={3} c="#FFFFFF" m={{ poli: true }} position={[0.5, 1.7, 0]} scale={[1, 1, 0.1]} /></group>
    <Crece t={t} d={0.25} position={[-2.75, 0.36, 1.5]}><group rotation={[0.3, t * 0.4, 0]}><Bola r={0.38} c={C.coral} /><Bola r={0.384} n={8} c={C.blanco} m={{ poli: true, op: 0.55 }} /></group></Crece>
    <Nube p={[-5, 12, -44]} k={1.7} t={t} /><Nube p={[2, 14.5, -46]} k={1.3} t={t} v={0.18} />
  </group>
);


// ---------- Teatro: escenario con telón, reflectores y público ----------
const Telon: React.FC<{ x0: number; n: number; z: number; h: number; c: string; t: number; paso?: number }> = ({ x0, n, z, h, c, t, paso = 0.52 }) => (
  <>{Array.from({ length: n }).map((_, i) => <Cil key={i} a={0.3} b={0.36} h={h} n={12} c={c} position={[x0 + i * paso, h / 2, z + (i % 2 ? 0.14 : 0) + 0.05 * s(t * 1.1 + i * 0.7)]} />)}</>
);
const Teatro: React.FC<{ t: number }> = ({ t }) => {
  const abre = res(t - 0.1, 5, 0.9);
  return (
    <group>
      <Caja t={[18, 0.4, 9.4]} r={0.04} c="#C07A45" position={[0, -0.2, -1.5]} />
      {Array.from({ length: 11 }).map((_, i) => <Caja key={i} t={[0.03, 0.02, 9.3]} r={0} c="#94582E" position={[-5 + i, 0.01, -1.5]} sinSombra />)}
      <Caja t={[18, 1.6, 0.2]} r={0} c="#7A2433" position={[0, -1.1, 3.25]} />
      <Telon x0={-9.4} n={37} z={-5.6} h={15} c="#8E1F33" t={t} />
      <Telon x0={-3.0 - 2.1 * abre - 3.6} n={8} z={-2.6} h={14} c="#D0303F" t={t} />
      <Telon x0={3.0 + 2.1 * abre} n={8} z={-2.6} h={14} c="#D0303F" t={t} />
      {Array.from({ length: 9 }).map((_, i) => <group key={i} position={[-6.8 + i * 1.7, 9.7, -1.9]}><Bola r={1.0} n={18} c="#D0303F" scale={[1, 0.85, 0.45]} /><Bola r={0.13} n={10} c={C.amarillo} position={[0, -0.86, 0.16]} /></group>)}
      <Caja t={[18, 3, 0.6]} r={0} c="#D0303F" position={[0, 11.4, -1.9]} />
      {[-1, 1].map((l) => (
        <group key={l} position={[l * 3.5, 9.0, 1.2]} rotation={[0.1, 0, l * (-0.36 + 0.05 * s(t * 1.3 + l))]}>
          <Cil a={0.26} b={0.36} h={0.7} n={18} c="#23283A" /><Cil a={0.34} b={0.34} h={0.05} n={18} c="#FFF3C4" m={{ luz: true }} position={[0, -0.37, 0]} />
          <Cil a={0.34} b={1.75} h={9.4} n={28} abierto c="#FFE9A8" m={{ luz: true, op: 0.1 }} position={[0, -5.1, 0]} sinSombra />
        </group>
      ))}
      {Array.from({ length: 9 }).map((_, i) => <group key={i} position={[-4.4 + i * 1.1, 0.02, 3.0]}><Cil a={0.17} h={0.14} n={14} c="#3B2417" position={[0, 0.06, 0]} /><Bola r={0.13} n={12} c={Math.floor(t * 3 + i) % 3 ? '#FFE08A' : '#FFFFFF'} m={{ luz: true }} position={[0, 0.17, 0]} /></group>)}
      {Array.from({ length: 14 }).map((_, i) => {
        const fila = i % 2, x = -3.9 + Math.floor(i / 2) * 1.3 + fila * 0.62, salta = Math.abs(s(t * 2.6 + i * 1.3)) * 0.1;
        return <group key={i} position={[x, -2.45 - fila * 0.42 + salta, 4.7 + fila * 1.25]}><Bola r={0.4} n={16} c={['#3A2140', '#2E2A52', '#4A1F33'][i % 3]} /><Capsula r={0.5} l={0.5} c={['#4B2B52', '#3A3566', '#5C2840'][i % 3]} position={[0, -0.85, 0]} /></group>;
      })}
    </group>
  );
};

// ---------- Oficina ----------
const Oficina: React.FC<{ t: number }> = ({ t }) => {
  const codigo = useLienzo(320, 200, (c, w, h) => { c.fillStyle = '#16213C'; c.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) { const k = (i + Math.floor(t * 2)) % 9; c.fillStyle = ['#5BF5B0', '#5BD8FF', '#FFD166', '#FF8A7A'][k % 4]; redondo(c, 18 + (k % 3) * 18, 18 + i * 25, 70 + ((k * 53) % 150), 12, 6); c.fill(); } }, [Math.floor(t * 2)]);
  const tabla = useLienzo(640, 420, (c, w, h) => {
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); const u = lim((t - 0.6) / 1.4);
    [C.turquesa, C.azul, C.amarillo, C.coral].forEach((k, i) => { c.fillStyle = k; const a = (70 + i * 62) * lim(u * 1.6 - i * 0.15); redondo(c, 60 + i * 84, 350 - a, 54, a + 1, 8); c.fill(); });
    c.strokeStyle = C.tinta; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.arc(520, 130, 62, -1.57, -1.57 + 6.28 * u); c.stroke(); c.beginPath(); c.moveTo(50, 366); c.lineTo(400, 366); c.stroke();
    for (let i = 0; i < 3; i++) { c.fillStyle = '#C9D3E2'; redondo(c, 450, 250 + i * 44, 140 - i * 26, 16, 8); c.fill(); }
  }, [Math.floor(Math.min(t, 2.1) * 15)]);
  const escritorio = (x: number, z: number, g: number, d: number) => (
    <Crece t={t} d={d} position={[x, 0, z]} rotation={[0, g, 0]}>
      <Caja t={[2.5, 0.13, 1.2]} r={0.05} c="#F4E3CB" position={[0, 1.35, 0]} />{[-1.1, 1.1].map((k) => <Caja key={k} t={[0.1, 1.3, 1.0]} r={0.02} c="#8C98AD" position={[k, 0.66, 0]} />)}
      <Caja t={[1.35, 0.88, 0.09]} r={0.05} c="#23283A" position={[-0.2, 2.1, -0.1]} /><mesh geometry={geo('plano1.22,.76', () => new THREE.PlaneGeometry(1.22, 0.76))} position={[-0.2, 2.1, -0.05]}><meshBasicMaterial map={codigo} toneMapped={false} /></mesh>
      <Cil a={0.05} h={0.3} n={10} c="#23283A" position={[-0.2, 1.55, -0.1]} /><Cil a={0.13} h={0.26} n={16} c={C.coral} position={[0.85, 1.55, 0.15]} />
      <Capsula r={0.34} l={0.42} c={C.turquesa} position={[-0.1, 1.5, 1.05]} /><Cil a={0.42} h={0.12} n={18} c={C.turquesa} position={[-0.1, 0.85, 0.95]} /><Cil a={0.06} h={0.8} n={8} c="#23283A" position={[-0.1, 0.42, 0.95]} />
    </Crece>
  );
  return (
    <group>
      <Suelo c="#DCC7A8" />
      <Caja t={[34, 0.02, 0.05]} r={0} c="#C9B08C" position={[0, 0.012, 1.4]} sinSombra /><Caja t={[34, 0.02, 0.05]} r={0} c="#C9B08C" position={[0, 0.012, -1.4]} sinSombra />
      {Array.from({ length: 13 }).map((_, i) => { const h = az('oh' + i, 5, 15); return <Caja key={i} t={[2.6, h, 2]} r={0.05} c={['#8FB7DC', '#A9C9E6', '#7FA8D1'][i % 3]} m={{ poli: true }} position={[-17 + i * 2.8, h / 2 - 1, -21 - (i % 3) * 2]} sinSombra />; })}
      <Caja t={[34, 1.0, 0.3]} r={0} c="#F3EDE3" position={[0, 0.5, -6]} /><Caja t={[34, 6, 0.3]} r={0} c="#F3EDE3" position={[0, 13.4, -6]} />
      {Array.from({ length: 9 }).map((_, i) => <Caja key={i} t={[0.2, 9.6, 0.26]} r={0} c="#F3EDE3" position={[-10.4 + i * 2.6, 5.6, -6]} />)}<Caja t={[34, 0.16, 0.26]} r={0} c="#F3EDE3" position={[0, 6.4, -6]} />
      <Crece t={t} d={0.15} position={[-2.75, 0, -4.4]} rotation={[0, 0.22, 0]}><Caja t={[3.1, 2.15, 0.12]} r={0.05} c="#B9C4D6" position={[0, 3.35, 0]} /><mesh geometry={geo('plano2.9,1.95', () => new THREE.PlaneGeometry(2.9, 1.95))} position={[0, 3.35, 0.07]}><meshBasicMaterial map={tabla} toneMapped={false} /></mesh>{[-1.2, 1.2].map((x) => <Cil key={x} a={0.05} h={2.3} n={8} c="#8C98AD" position={[x, 1.15, 0]} />)}</Crece>
      {escritorio(3.5, -2.7, -0.42, 0.1)}{escritorio(-4.3, -1.2, 0.5, 0.2)}
      {[-2.5, 0, 2.5].map((x, i) => <group key={x} position={[x, 9.5, -2.4]} rotation={[0, 0, 0.04 * s(t * 1.3 + i)]}><Cil a={0.02} h={4} n={6} c="#5A6478" position={[0, 2.2, 0]} /><Cil a={0.2} b={0.62} h={0.42} n={24} c={[C.amarillo, C.coral, C.turquesa][i]} /><Bola r={0.2} n={12} c="#FFF6D0" m={{ luz: true }} position={[0, -0.2, 0]} /></group>)}
      {[[-3.6, 1.7, 0], [4.0, 0.9, 1]].map(([x, z, i]) => <Crece key={x} t={t} d={0.3} position={[x, 0, z]}><Cil a={0.42} b={0.3} h={0.7} n={20} c={C.blanco} position={[0, 0.35, 0]} />{[0, 1, 2, 3, 4, 5].map((k) => <Capsula key={k} r={0.13} l={0.95} c={k % 2 ? '#3E9B4F' : '#57B971'} position={[0.3 * Math.cos(k * 1.05), 1.2, 0.3 * s(k * 1.05)]} rotation={[0.42 * s(k * 1.05), 0, -0.42 * Math.cos(k * 1.05) + 0.05 * s(t * 1.8 + k + i)]} />)}</Crece>)}
    </group>
  );
};

// ---------- Escuela ----------
const Escuela: React.FC<{ t: number }> = ({ t }) => {
  const gis = useLienzo(1100, 560, (c, w, h) => {
    c.fillStyle = '#2C6B57'; c.fillRect(0, 0, w, h); c.strokeStyle = '#F5FBF7'; c.fillStyle = '#F5FBF7'; c.lineWidth = 7; c.lineCap = 'round';
    const u = lim((t - 0.4) / 2.2), n = [[150, 130], [150, 280], [150, 430], [330, 200], [330, 360], [500, 280]];
    n.forEach(([x, y], i) => n.forEach(([a, b], j) => { if (a > x && a - x < 200 && u * 14 > i * 2 + j * 0.5) { c.globalAlpha = 0.55; c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); c.globalAlpha = 1; } }));
    n.forEach(([x, y], i) => { if (u * 6 > i) { c.beginPath(); c.arc(x, y, 26, 0, 7); c.fillStyle = '#2C6B57'; c.fill(); c.stroke(); } });
    c.fillStyle = '#FFE08A'; c.font = `800 92px sans-serif`; c.textAlign = 'left'; if (u > 0.35) c.fillText('1 + 1', 640, 170); if (u > 0.6) c.fillText('= 10', 640, 280);
    c.strokeStyle = '#FF9F8E'; if (u > 0.75) { c.beginPath(); c.moveTo(640, 440); for (let i = 0; i <= 40 * lim((u - 0.75) * 4); i++) c.lineTo(640 + i * 9, 440 - 54 * s(i / 4)); c.stroke(); }
  }, [Math.floor(Math.min(t, 2.8) * 15)]);
  return (
    <group>
      <Suelo c="#C98F5A" />
      {Array.from({ length: 9 }).map((_, i) => <Caja key={i} t={[34, 0.015, 0.05]} r={0} c="#B27A47" position={[0, 0.01, 4 - i * 1.4]} sinSombra />)}
      <Caja t={[34, 24, 0.3]} r={0} c="#F8DFA9" m={{ poli: true }} position={[0, 8, -6.2]} sinSombra /><Caja t={[34, 1.5, 0.34]} r={0} c="#E9BE78" position={[0, 0.75, -6.1]} sinSombra />
      <Crece t={t} d={0.02} position={[0, 0, -5.8]}><Caja t={[8.7, 4.5, 0.2]} r={0.08} c="#9A5E33" position={[0, 4.0, 0]} /><mesh geometry={geo('plano8.2,4.1', () => new THREE.PlaneGeometry(8.2, 4.1))} position={[0, 4.0, 0.12]}><meshBasicMaterial map={gis} toneMapped={false} /></mesh><Caja t={[8.2, 0.12, 0.34]} r={0.03} c="#7B4A2E" position={[0, 1.75, 0.2]} /></Crece>
      {Array.from({ length: 13 }).map((_, i) => <group key={i} position={[-6 + i, 9.6 - 0.75 * s((i / 12) * Math.PI), -5.4]} rotation={[0, 0, Math.PI + 0.12 * s(t * 2 + i)]}><Cono r={0.36} h={0.75} n={3} c={[C.coral, C.turquesa, C.amarillo, C.azul][i % 4]} scale={[1, 1, 0.12]} /></group>)}
      {[[-3.5, -1.9, 0.35], [3.7, -2.2, -0.35], [-4.4, 1.0, 0.5], [4.5, 0.7, -0.5]].map(([x, z, g], i) => (
        <Crece key={i} t={t} d={0.12 + i * 0.06} position={[x, 0, z]} rotation={[0, g, 0]}>
          <Caja t={[1.7, 0.12, 1.0]} r={0.05} c="#F0C27B" position={[0, 1.15, 0]} />{[[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]].map(([a, b], k) => <Cil key={k} a={0.05} h={1.1} n={8} c="#6E7A90" position={[a, 0.55, b]} />)}
          {[0, 1, 2].slice(0, 1 + (i % 3)).map((k) => <Caja key={k} t={[0.62, 0.15, 0.46]} r={0.03} c={[C.azul, C.coral, C.turquesa][(k + i) % 3]} position={[-0.3, 1.29 + k * 0.16, 0]} rotation={[0, 0.2 * k, 0]} />)}
          {i % 2 === 0 ? <group position={[0.45, 1.22, 0]}><Bola r={0.2} n={16} c={C.coral} position={[0, 0.2, 0]} /><Capsula r={0.03} l={0.1} c="#5F3621" position={[0, 0.44, 0]} /></group> : <group position={[0.42, 1.2, 0]}><Cil a={0.16} h={0.05} n={14} c="#6E7A90" position={[0, 0.03, 0]} /><Cil a={0.03} h={0.2} n={8} c="#6E7A90" position={[0, 0.14, 0]} /><group position={[0, 0.5, 0]} rotation={[0.3, t * 0.9, 0]}><Bola r={0.29} n={20} c="#3E8FD8" />{[0, 1, 2, 3].map((k) => <Roca key={k} r={0.13} irregular={0.4} semilla={k} c="#57B971" position={[0.2 * Math.cos(k * 1.7), 0.1 * s(k * 2.3), 0.2 * s(k * 1.7)]} />)}</group></group>}
        </Crece>
      ))}
    </group>
  );
};

export const MUNDOS: Record<string, React.FC<{ t: number }>> = { pradera: Pradera, ciudad: Ciudad, desierto: Desierto, cafeteria: Cafeteria, espacio: Espacio, servidores: Servidores, nieve: Nieve, playa: Playa, teatro: Teatro, oficina: Oficina, escuela: Escuela };
