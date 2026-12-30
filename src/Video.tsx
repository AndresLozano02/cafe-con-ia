import React, { useEffect, useState } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { AbsoluteFill, Composition, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import { ALTO, AMBIENTES, ANCHO, FPS, FUENTE } from './tema';
import { TOTAL, escenaEn } from './datos';
import { Escenario } from './tres/Escenario';
import { Graficos, OlaDeCafe } from './graficos';
import { Sonido } from './Sonido';
import { Catalogo } from './Catalogo';
import { cargaMarcas } from './marcas';

export const usaFuente = () => {
  const [lista, pon] = useState(false);
  const [espera] = useState(() => delayRender('Cargando la tipografía y los logos'));
  useEffect(() => {
    const f = new FontFace(FUENTE, `url(${staticFile('fuentes/bricolage.ttf')})`, { weight: '200 800', stretch: '75% 100%' });
    Promise.all([f.load(), cargaMarcas()]).then(([x]) => { document.fonts.add(x); pon(true); continueRender(espera); }).catch(cancelRender);
  }, [espera]);
  return lista;
};

/** escala3d < 1 dibuja el 3D más chico y lo agranda: más rápido en máquinas sin tarjeta gráfica. */
export const Video: React.FC<{ escala3d: number }> = ({ escala3d }) => {
  const f = useCurrentFrame(), lista = usaFuente();
  if (!lista) return null;
  const e = escenaEn(f), local = f - e.desde, amb = AMBIENTES[e.mundo];
  return (
    <AbsoluteFill style={{ background: amb.cielo }}>
      {!e.num && <AbsoluteFill style={{ inset: -700, background: `repeating-conic-gradient(from ${(f * 0.5).toFixed(2)}deg at 50% 50%, rgba(255,255,255,0.13) 0deg 9deg, transparent 9deg 18deg)` }} />}
      <ThreeCanvas width={ANCHO} height={ALTO} dpr={escala3d} shadows="percentage" flat gl={{ antialias: true, alpha: true }} camera={{ fov: 30, near: 1, far: 170, position: [0, 2, 20] }}>
        <Escenario key={e.id} e={e} f={local} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 46%, transparent 62%, rgba(12,18,44,0.24) 100%)' }} />
      {e.entra === 'corte' && local < 5 && <AbsoluteFill style={{ background: '#FFF6E4', opacity: 0.6 * (1 - local / 5) ** 1.5 }} />}
      <Graficos key={'g' + e.id} e={e} f={local} />
      <OlaDeCafe />
      <Sonido />
    </AbsoluteFill>
  );
};
export const Raiz: React.FC = () => (
  <>
    <Composition id="Noticias" component={Video} durationInFrames={TOTAL} fps={FPS} width={ANCHO} height={ALTO} defaultProps={{ escala3d: 1 }} />
    <Composition id="Sonido" component={Sonido} durationInFrames={TOTAL} fps={FPS} width={90} height={160} />
    <Composition id="Catalogo" component={Catalogo as unknown as React.FC<Record<string, unknown>>} durationInFrames={300} fps={FPS} width={ANCHO} height={ALTO} defaultProps={{ mundo: 'pradera' }} />
  </>
);
