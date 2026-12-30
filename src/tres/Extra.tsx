// Objetos hechos a la medida de una noticia. Claude Code agrega aquí los nuevos y se quedan para otros días.
// Mismas reglas que Utileria.tsx: origen en el piso, al centro; alto cercano a 3 y ancho cercano a 2.6.
import React from 'react';
import * as THREE from 'three';
import type { PU } from './Utileria';
import { C } from '../tema';
import { loma, suave } from '../movimiento';
import { Flotan } from './Robot';
import { Aro, Bola, Caja, Capsula, Cil, Extrusion, Pantalla, cabe, geo, mat, useLienzo } from './base';

/** Perro robot: mueve la cola y salta con {accion}. */
const PerroRobot: React.FC<PU> = ({ t, a }) => {
  const paso = Math.sin(t * 7), salto = a > 0 ? loma(a, 0, 0.6) * 0.9 : 0;
  return (
    <group position={[0, salto, 0]} rotation={[0, -0.6, 0]}>
      <Caja t={[1.9, 0.75, 0.8]} r={0.2} c={C.amarillo} position={[0, 1.25, 0]} />
      {[-0.7, 0.7].flatMap((x) => [-0.28, 0.28].map((z) => <Capsula key={`${x}${z}`} r={0.12} l={0.7} c={C.tinta} position={[x, 0.55, z]} rotation={[0, 0, 0.12 * paso * (x * z > 0 ? 1 : -1)]} />))}
      <Caja t={[0.75, 0.6, 0.62]} r={0.16} c={C.amarillo} position={[1.2, 1.75, 0]} />
      {[-0.16, 0.16].map((z) => <Bola key={z} r={0.08} c="#5BF5FF" m={{ luz: true }} position={[1.58, 1.82, z]} />)}
      <group position={[-0.95, 1.5, 0]} rotation={[0, 0, 0.9 + 0.3 * Math.sin(t * 16) * suave(t, 0.3, 0.8)]}><Cil a={0.05} b={0.09} h={0.7} c={C.tinta} position={[0, 0.35, 0]} /></group>
    </group>
  );
};

const cordon = () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.86, 0], [0.66, 2.36, 0.02], [0.92, 2.95, -0.1], [0.55, 3.42, -0.22], [0, 3.54, -0.26], [-0.55, 3.42, -0.22], [-0.92, 2.95, -0.1], [-0.66, 2.36, 0.02]].map((p) => new THREE.Vector3(...p)), true), 90, 0.06, 10, true);
const etiqueta = () => { const f = new THREE.Shape(); f.moveTo(-0.95, 0); f.lineTo(-0.62, 0.42); f.lineTo(0.95, 0.42); f.lineTo(0.95, -0.42); f.lineTo(-0.62, -0.42); f.closePath(); return f; };
/** Collar con IA y carita: parpadea y habla. `texto_objeto` cuelga una etiqueta de precio. Con {accion} salen corazones. */
const Collar: React.FC<PU> = ({ t, a, texto }) => {
  const mece = 0.09 * Math.sin(t * 2.1), guino = t % 2.6 > 2.45, habla = 0.5 + 0.5 * Math.sin(t * 13) * Math.sin(t * 3.1);
  const cara = useLienzo(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512); c.fillStyle = c.strokeStyle = '#1B2A4A'; c.lineWidth = 26; c.lineCap = 'round';
    for (const x of [166, 346]) { c.beginPath(); if (guino) { c.moveTo(x - 36, 210); c.lineTo(x + 36, 210); c.stroke(); } else { c.ellipse(x, 210, 30, 44, 0, 0, 7); c.fill(); } }
    c.beginPath(); c.ellipse(256, 316, 66, 22 + 34 * habla, 0, 0, Math.PI); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,110,130,0.55)'; for (const x of [104, 408]) { c.beginPath(); c.ellipse(x, 292, 34, 22, 0, 0, 7); c.fill(); }
  }, [Math.floor(t * 30)]);
  const precio = useLienzo(512, 256, (c, w, h) => { c.fillStyle = C.coral; c.fillRect(0, 0, w, h); c.fillStyle = '#FFF'; cabe(c, texto ?? '', w / 2, h / 2 + 6, 460, 190); }, [texto]);
  return (
    <group position={[0, 0.12 + 0.05 * Math.sin(t * 1.7), 0]} rotation={[0, -0.18 + 0.14 * Math.sin(t * 1.3), 0]}>
      <group position={[0, 3.5, 0]} rotation={[0, 0, mece]}>
        <group position={[0, -3.5, 0]}>
          <mesh geometry={geo('cordon-collar', cordon)} material={mat(C.tinta)} castShadow />
          <Cil a={0.13} h={0.24} c="#C9D3E6" m={{ brillo: 0.8 }} position={[0, 1.9, 0]} />
          <Aro r={0.99} g={0.075} c="#AEBBD2" m={{ metal: 0.4, brillo: 0.8 }} position={[0, 0.98, 0]} />
          <Bola r={1} c="#FFFFFF" m={{ brillo: 0.7 }} position={[0, 0.98, 0]} scale={[1.02 + 0.03 * habla, 1.02 - 0.02 * habla, 0.36]} />
          <Pantalla t={[1.36, 1.36]} tex={cara} transp position={[0, 1.0, 0.385]} />
          {texto && <group position={[-0.12, 2.72, 0.16]} rotation={[0, 0, -0.1 + 0.13 * Math.sin(t * 3.2)]}><group scale={1.12}><Extrusion nombre="etiqueta-precio" forma={etiqueta} g={0.1} c={C.coral} /><Pantalla t={[1.42, 0.7]} tex={precio} position={[0.14, 0, 0.12]} /></group></group>}
        </group>
      </group>
      {a > 0 && <Flotan t={a} dur={2.2} position={[0, 1.5, 0.7]} ancho={2.6} n={9} />}
    </group>
  );
};

export const EXTRA: Record<string, React.FC<PU>> = { perro: PerroRobot, collar: Collar };
