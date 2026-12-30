// Voz, música que baja cuando alguien habla y efectos disparados por las mismas señales del guion.
import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { ESCENAS, Escena, PASO, TOTAL, latidoDe } from './datos';
import { FPS } from './tema';
import { lim } from './movimiento';

const DE_GESTO: Record<string, [string, number]> = { sorpresa: ['boing', 0.5], celebra: ['brillo', 0.4], piensa: ['bip2', 0.32], nose: ['bip3', 0.32], rie: ['bip1', 0.3], triste: ['triste', 0.36], salta: ['salto', 0.34], palma: ['golpecito', 0.45], corazon: ['brillo', 0.35], fuerza: ['golpe', 0.4], saluda: ['bip1', 0.28], senala: ['pop', 0.3], arriba: ['pop', 0.3], se_tapa: ['boing', 0.35], a_ti: ['bip2', 0.3] };
const DE_OBJETO: Record<string, string> = { cohete: 'cohete', monedas: 'moneda', candado: 'candado', camion: 'puerta', claqueta: 'golpecito', regalo: 'brillo', foco: 'brillo', chip: 'whoosh', auto: 'whoosh', logo: 'brillo', logos: 'brillo' };

const golpes = (e: Escena): [number, string, number][] => {
  const r: [number, string, number][] = [];
  // Entrada de la escena: el video abre con golpe; los cortes secos llevan latigazo
  if (e.entra === 'nada') r.push([0, 'golpe', 0.75], [0, 'whoosh2', 0.4], [0.06, 'brillo', 0.3]);
  if (e.entra === 'corte') r.push([-0.1, 'whoosh', 0.42], [0, 'golpecito', 0.4]);
  if (e.entra === 'ola') { r.push([0.24, 'pop', 0.34]); if (e.mundo !== 'cafeteria' && !(e.n % 2)) r.push([0.34, 'golpe', 0.42]); }
  const tl = latidoDe(e); if (tl !== undefined) r.push([tl - 0.06, 'whoosh2', 0.2], [tl, 'golpecito', 0.42]);
  // Cada tarjeta nueva suena distinto
  e.laminas.forEach((l, i) => {
    if (l.c.tipo === 'texto' && i) r.push([l.ini, 'pop2', 0.4], [l.ini - 0.04, 'whoosh2', 0.2]);
    if (l.c.tipo === 'marcas') l.c.marcas.forEach((_, k) => r.push([l.ini + k * 0.13, 'pop2', 0.5]));
    if (l.c.tipo === 'dato') r.push([l.ini, 'cuenta', 0.42], [l.ini + 0.82, 'golpe', 0.5]);
    if (l.c.tipo === 'titular') r.push([l.ini - 0.04, 'whoosh', 0.36], [l.ini + PASO.subraya, 'bip1', 0.2]);
    if (l.c.tipo === 'compara') r.push([l.ini - 0.04, 'whoosh', 0.36], [l.ini + PASO.segundo - 0.04, 'whoosh2', 0.24], [l.ini + PASO.signo, 'golpecito', 0.45]);
    if (l.c.tipo === 'lista') l.c.puntos.forEach((_, k) => r.push([l.ini + k * PASO.lista, 'pop', 0.42]));
    if (l.c.tipo === 'sello') r.push([l.ini + 0.1, 'golpe', 0.85], [l.ini + 0.12, 'golpecito', 0.5]);
  });
  for (const g of e.gestos) if (DE_GESTO[g.que]) r.push([Math.max(0, g.en), DE_GESTO[g.que][0], DE_GESTO[g.que][1] * 0.8]);
  for (const q of e.senales) {
    if (q.que === 'objeto' && !(e.entra === 'nada' && q.en < 0.4)) r.push([q.en - 0.05, 'pop2', 0.45]);
    if (q.que === 'accion') r.push([q.en, DE_OBJETO[e.objeto ?? ''] ?? 'golpe', 0.5]);
    if (q.que === 'confeti') r.push([q.en, 'confeti', 0.55], [q.en + 0.08, 'brillo', 0.4]);
    if (q.que === 'acerca') r.push([q.en, 'whoosh', 0.2]);
    if (q.que === 'golpe') r.push([q.en, 'golpe', 0.6]);
    if (q.que === 'corazones' || q.que === 'estrellas') r.push([q.en, 'brillo', 0.42]);
  }
  return r;
};
const habla = (f: number) => { // 0..1: qué tanto hay voz alrededor de este cuadro
  const e = ESCENAS.findLast((x) => f >= x.desde); if (!e) return 0;
  const t = (f - e.desde) / FPS, a = e.palabras[0].ini, b = e.palabras.at(-1)!.fin;
  return lim((t - a + 0.25) / 0.25) * lim((b + 0.35 - t) / 0.35);
};
export const Sonido: React.FC = () => (
  <>
    <Audio src={staticFile('dia/musica.wav')} volume={(f) => (0.58 - 0.38 * habla(f)) * lim((TOTAL - f) / 5)} />
    {ESCENAS.map((e) => (
      <React.Fragment key={e.id}>
        <Sequence from={e.desde} durationInFrames={e.cuadros}><Audio src={staticFile(`dia/${e.id}.wav`)} /></Sequence>
        {e.entra === 'ola' && <Sequence from={e.desde - 11} durationInFrames={45}><Audio src={staticFile('sfx/ola.wav')} volume={0.62} /></Sequence>}
        {golpes(e).map(([t, q, v], i) => { const d = Math.max(0, e.desde + Math.round(t * FPS) - (t > 0 ? 1 : 0)); return d < TOTAL - 2 ? <Sequence key={i} from={d} durationInFrames={Math.min(75, TOTAL - d)}><Audio src={staticFile(`sfx/${q}.wav`)} volume={v * 1.25} /></Sequence> : null; })}
      </React.Fragment>
    ))}
  </>
);
