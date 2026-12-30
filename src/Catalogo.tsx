// Muestra suelta de un mundo, objeto, gesto o accesorio (para revisar piezas sin armar un guion).
import React from 'react';
import { ThreeCanvas } from '@remotion/three';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { ALTO, AMBIENTES, ANCHO } from './tema';
import type { Escena, Tarjeta } from './datos';
import { Graficos } from './graficos';
import { Escenario } from './tres/Escenario';
import { usaFuente } from './Video';

export interface PropsCatalogo { mundo: string; objeto?: string; texto?: string; marca?: string; marcas?: string[]; accesorios?: string[]; gesto?: string; n?: number; extra?: string; /** muestra una tarjeta de las de arriba */ tarjeta?: Tarjeta; titulo?: string }
export const Catalogo: React.FC<PropsCatalogo> = ({ mundo, objeto, texto, marca, marcas, accesorios, gesto, n = 1, extra, tarjeta, titulo = '' }) => {
  const f = useCurrentFrame();
  if (!usaFuente()) return null;
  const e = {
    id: 'catalogo', tipo: 'noticia', mundo, objeto, texto_objeto: texto, marca_objeto: marca, marcas, accesorios, entra: 'ola', num: 1, de: 3, laminas: tarjeta ? [{ c: { tipo: 'texto', texto: '' }, ini: 0, fin: 0.01 }, { c: tarjeta, ini: 0.01, fin: 999 }] : [{ c: { tipo: 'texto', texto: titulo }, ini: 0, fin: 999 }], titulo, voz: '', palabras: [], boca: [[0.35, 0.4]], cuadros: 300, desde: 0, n, dur: 10,
    senales: [...(objeto ? [{ que: 'objeto', en: 0.2 }, { que: 'accion', en: 1.6 }] : []), ...(extra ? [{ que: extra, en: 0.4 }] : [])], gestos: [{ que: gesto ?? (objeto ? 'senala' : 'explica'), en: 0.2 }],
  } as unknown as Escena;
  return (
    <AbsoluteFill style={{ background: AMBIENTES[mundo].cielo }}>
      <ThreeCanvas width={ANCHO} height={ALTO} shadows="percentage" flat gl={{ antialias: true, alpha: true }} camera={{ fov: 30, near: 1, far: 170, position: [0, 2, 20] }}><Escenario e={e} f={f} /></ThreeCanvas>
      {(tarjeta || titulo) && <Graficos e={{ ...e, id: titulo ? 'n1' : 'n1b', etiqueta: marcas?.[0] }} f={f} />}
    </AbsoluteFill>
  );
};
