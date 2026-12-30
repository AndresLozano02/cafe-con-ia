// Piezas 3D básicas con geometrías y materiales compartidos (menos memoria y más rápido sin tarjeta gráfica).
import React, { createContext, useContext, useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { ThreeElements } from '@react-three/fiber';
import { FUENTE } from '../tema';

type Malla = Omit<ThreeElements['mesh'], 'args'>;
type V3 = [number, number, number];

const materiales = new Map<string, THREE.Material>();
interface OpMat { poli?: boolean; brillo?: number; emite?: number; op?: number; metal?: number; luz?: boolean; doble?: boolean }
/** Sin opciones la pieza es lisa y mate. brillo o metal = refleja la luz de estudio, como juguete nuevo; tarda más en dibujarse, así que va solo en lo principal. poli = caras planas (estilo papel); luz = color puro sin sombras (pantallas, focos). */
export const mat = (color: string, o: OpMat = {}) => {
  const k = color + JSON.stringify(o);
  let m = materiales.get(k);
  if (!m) {
    const comun = { color, transparent: o.op !== undefined, opacity: o.op ?? 1, side: o.doble ? THREE.DoubleSide : THREE.FrontSide, depthWrite: o.op === undefined || o.op > 0.9 };
    m = o.luz
      ? new THREE.MeshBasicMaterial({ ...comun, toneMapped: false })
      : o.poli || (o.brillo === undefined && o.metal === undefined)
        ? new THREE.MeshLambertMaterial({ ...comun, flatShading: !!o.poli, emissive: color, emissiveIntensity: o.emite ?? 0 })
        : new THREE.MeshStandardMaterial({ ...comun, roughness: 1 - (o.brillo ?? 0.45), metalness: o.metal ?? 0, emissive: o.metal === 1 ? '#C8620A' : color, emissiveIntensity: o.emite ?? 0 });
    // Los reflejos fuertes del oro se van a blanco cálido, como en una foto; sin esto salían amarillo limón
    if (o.metal === 1) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(1.0, 0.93, 0.72), smoothstep(0.55, 2.1, outgoingLight.g));\n#include <opaque_fragment>'); };
    materiales.set(k, m);
  }
  return m;
};
/** Oro pulido: es metal de verdad, solo refleja la luz de estudio. Así se ve dorado en todos los mundos; un amarillo pintado se vuelve aceituna con la luz azul o verde del fondo. */
export const ORO: OpMat = { metal: 1, brillo: 0.7, emite: 0.14 };
export const DORADO = '#FFC24A';
const geometrias = new Map<string, THREE.BufferGeometry>();
export const geo = <T extends THREE.BufferGeometry>(k: string, crea: () => T): T => {
  let g = geometrias.get(k);
  if (!g) geometrias.set(k, (g = crea()));
  return g as T;
};

interface Base extends Malla { c: string; m?: OpMat; sinSombra?: boolean }
const pieza = (g: THREE.BufferGeometry, { c, m, sinSombra, ...p }: Base) => (
  <mesh geometry={g} material={mat(c, m)} castShadow={!sinSombra && !m?.luz && m?.op === undefined} receiveShadow={!m?.luz} {...p} />
);

/** Qué tan finas salen las piezas redondas; 1 = normal. Los robots chiquitos llevan menos: de ese tamaño no se nota y el video se dibuja más rápido. */
export const Detalle = createContext(1);
const fino = (n: number, k: number, min = 6) => Math.max(min, Math.round(n * k));

export const Caja: React.FC<Base & { t: V3; r?: number }> = ({ t, r = 0.08, ...p }) => {
  const rr = Math.min(r, Math.min(...t) / 2 - 0.001), n = fino(rr > 0.25 ? 8 : 4, useContext(Detalle), 2);
  return pieza(geo(`caja${t}|${rr}|${n}`, () => (rr > 0.004 ? new RoundedBoxGeometry(t[0], t[1], t[2], n, rr) : new THREE.BoxGeometry(...t))), p);
};
export const Bola: React.FC<Base & { r?: number; n?: number }> = ({ r = 1, n: pide, ...p }) => {
  const k = useContext(Detalle), n = pide ?? fino(r < 0.3 ? 30 : r < 1.2 ? 44 : 64, k);
  return pieza(geo(`bola${r}|${n}`, () => new THREE.SphereGeometry(r, n, Math.round(n * 0.7))), p);
};
export const Cil: React.FC<Base & { a?: number; b?: number; h?: number; n?: number; abierto?: boolean }> = ({ a = 1, b = a, h = 1, n: pide, abierto = false, ...p }) => {
  const k = useContext(Detalle), n = pide ?? fino(48, k);
  return pieza(geo(`cil${a}|${b}|${h}|${n}|${abierto}`, () => new THREE.CylinderGeometry(a, b, h, n, 1, abierto)), p);
};
export const Cono: React.FC<Base & { r?: number; h?: number; n?: number }> = ({ r = 1, h = 1, n: pide, ...p }) => {
  const k = useContext(Detalle), n = pide ?? fino(48, k);
  return pieza(geo(`cono${r}|${h}|${n}`, () => new THREE.ConeGeometry(r, h, n)), p);
};
export const Aro: React.FC<Base & { r?: number; g?: number; arco?: number; n?: number }> = ({ r = 1, g = 0.1, arco = Math.PI * 2, n: pide, ...p }) => {
  const k = useContext(Detalle), n = pide ?? fino(r < 0.3 ? 32 : 60, k), m = fino(g < 0.08 ? 10 : 16, k);
  return pieza(geo(`aro${r}|${g}|${arco}|${n}|${m}`, () => new THREE.TorusGeometry(r, g, m, n, arco)), p);
};
export const Capsula: React.FC<Base & { r?: number; l?: number }> = ({ r = 0.1, l = 1, ...p }) => {
  const k = useContext(Detalle), n = fino(r < 0.08 ? 14 : 24, k), m = fino(r < 0.08 ? 5 : 8, k, 3);
  return pieza(geo(`cap${r}|${l}|${n}`, () => new THREE.CapsuleGeometry(r, l, m, n)), p);
};
/** Piedra o copa de árbol de caras planas. d = subdivisiones, irregular = qué tan deforme. */
export const Roca: React.FC<Base & { r?: number; d?: number; irregular?: number; semilla?: number }> = ({ r = 1, d = 1, irregular = 0, semilla = 1, m, ...p }) =>
  pieza(geo(`roca${r}|${d}|${irregular}|${semilla}`, () => {
    const g = new THREE.IcosahedronGeometry(r, d);
    if (irregular) {
      const pos = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        // el desplazamiento depende de la posición, así las caras vecinas siguen unidas
        const k = 1 + irregular * (Math.sin(v.x * 5.1 + semilla) + Math.sin(v.y * 4.3 + semilla * 2) + Math.sin(v.z * 6.7 + semilla * 3)) / 3;
        pos.setXYZ(i, v.x * k, v.y * k, v.z * k);
      }
      g.computeVertexNormals();
    }
    return g;
  }), { ...p, m: { poli: true, ...m } });
/** Pieza torneada: `perfil` es la silueta [radio, altura] de abajo hacia arriba; `dobla` mueve cada punto (alas de sombrero, telas). */
export const Torno: React.FC<Base & { nombre: string; perfil: [number, number][]; n?: number; dobla?: (v: THREE.Vector3) => void }> = ({ nombre, perfil, n = 60, dobla, m, ...p }) =>
  pieza(geo(`torno${nombre}`, () => {
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(perfil.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(perfil.length * 5), n);
    if (dobla) { const q = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { dobla(v.fromBufferAttribute(q, i)); q.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); }
    return g;
  }), { ...p, m: { doble: true, ...m } }); // es una cáscara: por los dos lados, para que no se cuele la luz
/** Sombra suave pegada al piso, justo debajo de algo: lo asienta. k = ancho. */
export const Asiento: React.FC<{ k?: number; fuerza?: number } & Malla> = ({ k = 1, fuerza = 0.34, ...p }) => {
  const tex = useLienzo(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(18,14,40,1)'); g.addColorStop(0.45, 'rgba(18,14,40,0.55)'); g.addColorStop(1, 'rgba(18,14,40,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, []);
  return <mesh geometry={geo('plano1,1', () => new THREE.PlaneGeometry(1, 1))} rotation={[-Math.PI / 2, 0, 0]} scale={[k, k * 0.72, 1]} renderOrder={1} {...p}><meshBasicMaterial map={tex} transparent opacity={fuerza} depthWrite={false} toneMapped={false} /></mesh>;
};
/** Luz de estudio que se refleja en las piezas lisas (cajas de luz arriba y a los lados): les da volumen de juguete de verdad. La textura se calcula una vez por navegador. */
const estudios = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
export const estudio = (gl: THREE.WebGLRenderer) => {
  let t = estudios.get(gl);
  if (!t) {
    const esc = new THREE.Scene(), pon = (g: THREE.BufferGeometry, c: THREE.Color, en: V3, mira = true) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false })); m.position.set(...en); if (mira) m.lookAt(0, 0, 0); esc.add(m); };
    const cupula = new THREE.SphereGeometry(20, 24, 16), col: number[] = [], pos = cupula.attributes.position;
    for (let i = 0; i < pos.count; i++) { const u = pos.getY(i) / 20, k = u > 0 ? 0.42 + 0.4 * u : 0.42 + 0.3 * u; col.push(k, k * 0.985, k * 0.96); }
    cupula.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); esc.add(new THREE.Mesh(cupula, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));
    pon(new THREE.PlaneGeometry(9, 6), new THREE.Color(5.5, 5.3, 5), [7, 11, 9]); pon(new THREE.PlaneGeometry(4, 11), new THREE.Color(3.2, 3.4, 3.8), [-13, 4, 5]); pon(new THREE.PlaneGeometry(12, 3), new THREE.Color(2.4, 2.4, 2.6), [0, 9, -13]);
    const pm = new THREE.PMREMGenerator(gl), antes = gl.getRenderTarget(); t = pm.fromScene(esc, 0.03, 0.1, 100, { size: 64 }).texture; /* chica: el reflejo es suave y así se calcula en un instante */ gl.setRenderTarget(antes); estudios.set(gl, t);
  }
  return t;
};
/** Pone el reflejo de estudio en los materiales que brillan. Se llama en cada cuadro, porque los materiales se crean conforme aparecen las piezas. */
export const reflejos = (gl: THREE.WebGLRenderer, fuerza: number) => {
  const t = estudio(gl);
  for (const m of materiales.values()) if (m instanceof THREE.MeshStandardMaterial) { if (m.envMap !== t) { m.envMap = t; m.needsUpdate = true; } m.envMapIntensity = m.metalness > 0.8 ? 1.15 : fuerza; /* el metal solo se ve por lo que refleja */ }
};
/** Figura plana con grosor (flechas, estrellas, corazones). */
export const Extrusion: React.FC<Base & { nombre: string; forma: () => THREE.Shape; g?: number; bisel?: number }> = ({ nombre, forma, g = 0.2, bisel = 0.05, ...p }) =>
  pieza(geo(`ext${nombre}|${g}|${bisel}`, () => {
    const e = new THREE.ExtrudeGeometry(forma(), { depth: g, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 4, curveSegments: 18 });
    e.center();
    return e;
  }), p);

export const formaCorazon = () => {
  const f = new THREE.Shape();
  f.moveTo(0, 0.35); f.bezierCurveTo(0, 0.62, -0.5, 0.72, -0.5, 0.3); f.bezierCurveTo(-0.5, 0, -0.2, -0.2, 0, -0.5);
  f.bezierCurveTo(0.2, -0.2, 0.5, 0, 0.5, 0.3); f.bezierCurveTo(0.5, 0.72, 0, 0.62, 0, 0.35);
  return f;
};
export const formaEstrella = (n = 5, a = 0.5, b = 0.22) => () => {
  const f = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, w = (i * Math.PI) / n + Math.PI / 2; f[i ? 'lineTo' : 'moveTo'](Math.cos(w) * r, Math.sin(w) * r); }
  f.closePath();
  return f;
};
export const formaFlecha = () => {
  const f = new THREE.Shape();
  f.moveTo(-0.14, -0.6); f.lineTo(0.14, -0.6); f.lineTo(0.14, 0.05); f.lineTo(0.4, 0.05); f.lineTo(0, 0.6); f.lineTo(-0.4, 0.05); f.lineTo(-0.14, 0.05); f.closePath();
  return f;
};
export const formaRayo = () => {
  const f = new THREE.Shape();
  f.moveTo(0.1, 0.6); f.lineTo(-0.32, -0.08); f.lineTo(-0.02, -0.08); f.lineTo(-0.14, -0.6); f.lineTo(0.32, 0.12); f.lineTo(0.03, 0.12); f.closePath();
  return f;
};

type Pinta = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/** Textura dibujada en 2D (caras, pantallas, letreros). Se repinta cuando cambian las dependencias. */
export const useLienzo = (w: number, h: number, pinta: Pinta, deps: React.DependencyList) => {
  const tex = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    return t;
  }, [w, h]);
  useMemo(() => {
    const c = (tex.image as HTMLCanvasElement).getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.globalAlpha = 1;
    pinta(c, w, h);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex, ...deps]);
  return tex;
};
export const Pantalla: React.FC<{ t: [number, number]; tex: THREE.Texture; transp?: boolean } & Malla> = ({ t, tex, transp, ...p }) => (
  <mesh geometry={geo(`plano${t}`, () => new THREE.PlaneGeometry(...t))} {...p}>
    <meshBasicMaterial map={tex} toneMapped={false} transparent={transp} />
  </mesh>
);
export const letra = (tam: number, peso = 800) => `${peso} ${tam}px ${FUENTE}, sans-serif`;
export const redondo = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
/** Escribe centrado y encoge el texto hasta que quepa. */
export const cabe = (c: CanvasRenderingContext2D, txt: string, x: number, y: number, ancho: number, tam: number, peso = 800) => {
  let k = tam; c.font = letra(k, peso);
  while (c.measureText(txt).width > ancho && k > 12) c.font = letra((k -= 2), peso);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y);
};

const ARRIBA = new THREE.Vector3(0, 1, 0);
/** Orienta una pieza (que apunta a +Y) del punto a al punto b. */
export const tramo = (a: THREE.Vector3, b: THREE.Vector3) => {
  const d = b.clone().sub(a), l = d.length();
  return { position: a.clone().addScaledVector(d, 0.5), quaternion: new THREE.Quaternion().setFromUnitVectors(ARRIBA, d.normalize()), l };
};
