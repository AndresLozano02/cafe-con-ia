// Una escena completa en 3D: luces, mundo, robot, objeto, efectos y cámara.
import React, { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AMBIENTES, FPS } from '../tema';
import { Escena, cuando, golpesDe, latidoDe } from '../datos';
import { lim, mezcla, res } from '../movimiento';
import { Crece, MUNDOS } from './Mundos';
import { Flotan, Robot } from './Robot';
import { Confeti, Polvo, UTILERIA } from './Utileria';
import { EXTRA } from './Extra';
import { Asiento, reflejos } from './base';

const EN_CAFE = 'cafeteria', CON_SOMBRERO = new Set(['navidad', 'casco', 'detective', 'vaquero', 'birrete', 'corona', 'chef', 'fiesta', 'copa']);
const s = Math.sin;

/** Encuadres. Con cada tarjeta nueva la cámara corta a otro, así la imagen cambia cada 3 o 4 segundos; entre cortes solo avanza despacio, para que dé tiempo de leer. */
type Plano = 'abierto' | 'medio' | 'cara' | 'objeto' | 'bajo';
interface Toma { ini: number; plano: Plano }
export const tomasDe = (e: Escena): Toma[] => {
  const tObj = e.objeto ? cuando(e, 'objeto') ?? 1.2 : 999, tAcc = cuando(e, 'accion') ?? -9, acerca = e.senales.filter((q) => q.que === 'acerca').map((q) => q.en), r: Toma[] = [];
  e.laminas.forEach((l, i) => {
    const fin = Math.min(l.fin, e.dur), sale = tObj >= l.ini - 0.25 && tObj < fin - 0.3 && !(e.entra === 'nada' && i === 0), hay = tObj < l.ini - 0.25 || (e.entra === 'nada' && tObj < 0.4), antes = r.at(-1)?.plano;
    let plano: Plano;
    if (sale) plano = antes === 'abierto' ? 'medio' : 'abierto'; // el objeto entra: tienen que verse los dos
    else if (acerca.some((x) => Math.abs(x - l.ini) < 0.35)) plano = 'cara';
    else if (i === 0) plano = e.entra === 'nada' ? 'medio' : e.n % 2 ? 'medio' : 'bajo';
    else if (hay && e.tipo !== 'cierre' && tAcc > l.ini - 0.1 && tAcc < fin - 0.4) plano = 'objeto'; // toma de detalle: el objeto solo cuando hace algo
    else { const giro: Plano[] = ['cara', 'bajo', 'medio', 'abierto'], k = (i + e.n) % 4; plano = giro.slice(k).concat(giro).find((p) => p !== antes && !(p === 'cara' && r.some((x) => x.plano === 'cara')))!; }
    r.push({ ini: l.ini, plano });
    // El detalle dura poco: si la tarjeta sigue, la cámara regresa con el robot, de preferencia cuando empieza otra frase
    if (plano === 'objeto' && fin - l.ini > 3.7) {
      const lejos = (en: number) => Math.abs(en - l.ini - 2.6), ps = e.palabras.map((p, k) => ({ en: p.ini, mal: lejos(p.ini) + (/[.!?…:]$/.test(e.palabras[k - 1]?.t ?? '') ? 0 : /[,;]$/.test(e.palabras[k - 1]?.t ?? '') ? 0.7 : 1.3) }));
      const regreso = ps.filter((p) => p.en > Math.max(l.ini + 1.8, tAcc + 1.3) && p.en < fin - 1.2).sort((x, y) => x.mal - y.mal)[0];
      if (regreso) r.push({ ini: regreso.en - 0.07, plano: 'medio' });
    }
  });
  return r;
};

export const Escenario: React.FC<{ e: Escena; f: number }> = ({ e, f }) => {
  const t = f / FPS, amb = AMBIENTES[e.mundo], cafe = e.mundo === EN_CAFE;
  const Mundo = MUNDOS[e.mundo], Objeto = e.objeto ? UTILERIA[e.objeto] ?? EXTRA[e.objeto] : undefined;
  const cueObj = cuando(e, 'objeto') ?? 1.2, tObj = Objeto ? (e.entra === 'nada' && cueObj < 0.4 ? -0.8 : cueObj) : undefined; // en el gancho ya está puesto desde el primer cuadro
  const tAcc = cuando(e, 'accion');
  const hayObj = tObj === undefined ? 0 : res(t - tObj + 0.12, 9, 0.75);
  const xr = mezcla(0, cafe ? -1.15 : -1.42, hayObj);

  // En la cafetería, con objeto, la cámara se aleja un poco: el robot queda a la izquierda y sin eso se le corta la oreja
  // Cámara: corte seco a otro encuadre con cada tarjeta, empujón leve al entrar, avance lento y acercamientos por señal
  const tomas = tomasDe(e), toma = tomas.findLast((x) => x.ini <= t) ?? tomas[0], ut = t - toma.ini, lado = e.n % 2 ? 1 : -1;
  const alto = e.accesorios?.some((a) => CON_SOMBRERO.has(a)) ? 0.3 : 0, CARA = { D: cafe ? 12.6 : 14, ly: (cafe ? 3.85 : 3.3) + alto, lx: xr, cy: cafe ? 3.1 : 2.1, orb: 0.14 * lado };
  const P = ({
    abierto: { D: cafe ? 16.2 + 1.5 * hayObj : 20.7, ly: cafe ? 3.36 : 2.54, lx: cafe ? -0.1 * hayObj : 0, cy: cafe ? 3.1 : 1.95, orb: 0.09 * lado },
    medio: { D: cafe ? 15.2 + 1.9 * hayObj : 17, ly: (cafe ? 3.55 : 2.95) + alto / 2, lx: cafe ? -0.1 * hayObj : xr * 0.3, cy: cafe ? 3.3 : 2.5, orb: -0.24 * lado },
    cara: CARA,
    objeto: { D: cafe ? 10.6 : 14, ly: cafe ? 3.1 : 2.4, lx: cafe ? 1.15 : 1.66, cy: cafe ? 3.3 : 2.9, orb: 0.2 * lado },
    bajo: { D: cafe ? 15.4 + 1.9 * hayObj : 17.4, ly: (cafe ? 3.7 : 3.2) + alto / 2, lx: cafe ? -0.08 * hayObj : xr * 0.35, cy: cafe ? 2.2 : 0.75, orb: 0.16 * lado },
  } as Record<Plano, typeof CARA>)[toma.plano];
  let cerca = 0;
  for (const q of e.senales) {
    if (q.en > t || q.en < toma.ini + 0.35) continue;
    if (q.que === 'acerca') cerca = mezcla(cerca, 1, res(t - q.en, 6, 0.95));
    if (q.que === 'aleja' || q.que === 'objeto') cerca = mezcla(cerca, 0, res(t - q.en, 6, 0.95));
  }
  const tl = latidoDe(e), tiron = tl !== undefined && t < e.laminas[0].fin ? (cafe ? 0.075 - 0.027 * hayObj : 0.075) * res(t - tl, 15, 0.6) : 0;
  const D = (1 - tiron) * mezcla(P.D, CARA.D, cerca) * (1 + 0.06 * Math.exp(-ut * 8) + 0.03 - 0.06 * lim(ut / 6)), ly = mezcla(P.ly, CARA.ly, cerca), lx = mezcla(P.lx, CARA.lx, cerca) - 1.6 * tiron * hayObj, cy = mezcla(P.cy, CARA.cy, cerca);
  const sacude = golpesDe(e).reduce((m, x) => (x <= t ? Math.max(m, 0.2 * Math.exp(-(t - x) * 7)) : m), 0);
  const orb = mezcla(P.orb, CARA.orb, cerca) + 0.05 * lado * (0.5 - lim(ut / 6));
  const { camera, gl } = useThree();
  useLayoutEffect(() => reflejos(gl, amb.oscuro ? 0.32 : 0.45));
  useLayoutEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    c.fov = 30; c.near = 1; c.far = 170;
    c.position.set(lx + D * s(orb) + sacude * s(t * 71), cy + sacude * s(t * 83), D * Math.cos(orb));
    c.lookAt(lx, ly + sacude * 0.5 * s(t * 64), 0);
    c.updateProjectionMatrix();
  });

  const ojos = e.senales.filter((q) => q.que.startsWith('ojos:') && q.en <= t).at(-1)?.que.slice(5);
  const tConf = e.senales.filter((q) => q.que === 'confeti' && q.en <= t).at(-1)?.en;
  const tCor = cuando(e, 'corazones'), tEst = cuando(e, 'estrellas');
  return (
    <>
      <fog attach="fog" args={[amb.niebla, amb.cerca, amb.lejos]} />
      <hemisphereLight args={[amb.alto, amb.bajo, amb.fuerzaAmb]} />
      <directionalLight position={[7, 13, 10]} intensity={amb.fuerzaSol} color={amb.sol} castShadow shadow-mapSize={[2048, 2048]} shadow-radius={2.6} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-7.6} shadow-camera-right={7.6} shadow-camera-top={8} shadow-camera-bottom={-7.4} shadow-camera-near={2} shadow-camera-far={42} />
      <directionalLight position={[-9, 6, -8]} intensity={1.15} color={amb.oscuro ? '#9FB4FF' : '#FFFFFF'} />
      <Mundo t={t} />
      {!cafe && <Asiento k={3.4} position={[xr, 0.02, 0.05]} />}
      {!cafe && Objeto && t > tObj! && <Asiento k={3.5 * lim(hayObj)} fuerza={0.3} position={[1.46, 0.021, 0.1]} />}
      {/* En la toma del objeto el robot se hace a un lado: ahí solo se ve el objeto */}
      <group position={[toma.plano === 'objeto' ? xr - 0.9 : xr, cafe ? 0.34 : 0, cafe ? 0.15 : 0]}>
        <Robot t={t} senales={e.gestos} boca={e.boca} fps={FPS} accesorios={e.accesorios} ojos={ojos} entrada={e.entra === 'nada' ? 'brinca' : e.entra === 'corte' ? 'ninguna' : cafe ? 'sube' : e.n % 2 ? 'lado' : 'cae'} />
        {e.entra === 'ola' && !cafe && !(e.n % 2) && <Polvo t={t - 0.35} />}
        {tCor !== undefined && <Flotan t={t - tCor} dur={2.6} position={[0, 2.6, 0.9]} ancho={3} />}
        {tEst !== undefined && <Flotan t={t - tEst} dur={2.6} que="estrella" position={[0, 2.6, 0.9]} ancho={3} />}
      </group>
      {Objeto && t > tObj! && (
        <Crece t={t - tObj!} position={cafe ? [1.24, 1.6, 1.55] : [1.46, 0, 0.1]} scale={cafe ? 0.62 : 0.94}>
          <Objeto t={t - tObj!} a={tAcc === undefined ? -99 : t - tAcc} texto={e.texto_objeto} marca={e.marca_objeto ?? (e.objeto === 'logo' ? e.marcas?.[0] : undefined)} marcas={e.marcas} />
        </Crece>
      )}
      {tConf !== undefined && <Confeti t={t - tConf} />}
    </>
  );
};
