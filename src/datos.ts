// Une el guion del día con los tiempos de la voz: cuándo empieza cada escena, cuándo entra cada tarjeta y dónde corta la cámara.
import guionCrudo from './dia/guion.json';
import vozCruda from './dia/voz.json';
import { FPS } from './tema';
import { Senal, esGesto } from './movimiento';

/** Un lado de una comparación: un logo, un texto o los dos. */
export interface Lado { texto?: string; marca?: string }
/** Lo que se ve arriba. Cambia con cada {sigue} de la voz. */
export type Tarjeta =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'dato'; numero: number; antes?: string; despues?: string; texto: string; decimales?: number }
  | { tipo: 'marcas'; marcas: string[]; signo?: string; texto?: string }
  | { tipo: 'titular'; medio: string; texto: string; resalta?: string; fecha?: string }
  | { tipo: 'compara'; a: Lado; b: Lado; signo?: string }
  | { tipo: 'lista'; puntos: string[] }
  | { tipo: 'sello'; texto: string; color?: string };
export interface EscenaGuion {
  id: string; tipo: 'gancho' | 'noticia' | 'cierre'; mundo: string; etiqueta?: string; marcas?: string[]; titulo: string; tarjetas?: Tarjeta[]; voz: string;
  objeto?: string; texto_objeto?: string; marca_objeto?: string; accesorios?: string[]; fuente?: string;
}
interface VozEscena { id: string; cuadros: number; palabras: { t: string; ini: number; fin: number }[]; senales: Senal[]; boca: [number, number][] }
export interface Lamina { c: Tarjeta; ini: number; fin: number }
export interface Escena extends EscenaGuion, Omit<VozEscena, 'id'> {
  desde: number; gestos: Senal[]; n: number; dur: number;
  laminas: Lamina[];
  /** Cómo entra: 'ola' de café (cambia de noticia), 'corte' seco (sigue la misma idea) o 'nada' (el primer cuadro del video). */
  entra: 'ola' | 'corte' | 'nada';
  /** Número de noticia y cuántas hay (0 en gancho y cierre). */
  num: number; de: number;
}

const voz = vozCruda as unknown as VozEscena[];
const guion = guionCrudo as unknown as { fecha?: string; escenas: EscenaGuion[] };
/** n1 y n1b son la misma noticia. */
export const numeroDe = (id: string) => Number(id.match(/^n(\d)/)?.[1] ?? 0);
const hereda = (e: EscenaGuion): EscenaGuion => { const p = numeroDe(e.id) ? guion.escenas.find((x) => numeroDe(x.id) === numeroDe(e.id))! : e; return { ...e, fuente: e.fuente ?? p.fuente, etiqueta: e.etiqueta ?? p.etiqueta, marcas: e.marcas ?? p.marcas }; };
export const entradaDe = (es: { id: string }[], i: number): Escena['entra'] => (i === 0 ? 'nada' : numeroDe(es[i].id) && numeroDe(es[i - 1].id) && numeroDe(es[i].id) !== numeroDe(es[i - 1].id) ? 'ola' : 'corte');

let desde = 0;
export const ESCENAS: Escena[] = guion.escenas.map((e, n) => {
  const v = voz.find((x) => x.id === e.id)!;
  const dur = v.cuadros / FPS, entra = entradaDe(guion.escenas, n);
  const gestos = v.senales.filter((s) => esGesto(s.que));
  if (!gestos.length || gestos[0].en > 0.7) gestos.unshift({ que: e.tipo === 'gancho' ? 'sorpresa' : e.tipo === 'noticia' ? 'explica' : 'a_ti', en: entra === 'ola' ? 0.45 : 0.02 });
  if (entra === 'nada') gestos[0] = { ...gestos[0], en: -0.7 }; // el primer cuadro es la portada: el robot ya está en su pose, sin parpadear
  // Si viene la ola, el robot brinca para escapar de ella
  if (n < guion.escenas.length - 1 && entradaDe(guion.escenas, n + 1) === 'ola') gestos.push({ que: 'salta', en: dur - 0.42 });
  const sigue = v.senales.filter((s) => s.que === 'sigue').map((s) => Math.max(0, s.en - 0.07));
  const cartas: Tarjeta[] = [{ tipo: 'texto', texto: e.titulo }, ...(e.tarjetas ?? []).slice(0, sigue.length)];
  const laminas = cartas.map((c, i) => ({ c, ini: i ? sigue[i - 1] : 0, fin: i < cartas.length - 1 ? sigue[i] : 999 }));
  const lista: Escena = { ...hereda(e), ...v, gestos, laminas, desde, n, dur, entra, num: numeroDe(e.id), de: Math.max(...guion.escenas.map((x) => numeroDe(x.id))) };
  desde += v.cuadros;
  return lista;
});
export const TOTAL = desde;
export const escenaEn = (f: number) => ESCENAS.findLast((e) => f >= e.desde) ?? ESCENAS[0];
/** Segundo de la escena en que ocurre una señal (o undefined). */
export const cuando = (e: Escena, que: string) => e.senales.find((s) => s.que === que)?.en;
/** En el gancho, a media primera tarjeta la cámara da un tirón y la clave del título late, justo al empezar una palabra: nada se queda quieto dos segundos. */
export const latidoDe = (e: Escena) => {
  const l = e.laminas[0], d = l.fin - l.ini, m = l.ini + d * 0.5;
  return e.tipo === 'gancho' && d > 1.7 && e.palabras.length ? e.palabras.map((p) => p.ini).reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)) : undefined;
};
/** Cuándo entra cada parte de una tarjeta, en segundos desde que aparece. Van de una en una para que dé tiempo de leerlas; graficos.tsx las dibuja y Sonido.tsx las hace sonar. */
export const PASO = { lista: 0.6, segundo: 0.45, signo: 0.75, subraya: 0.8 } as const;
/** Momentos en que algo pega fuerte: tiemblan la cámara y lo que está escrito. */
export const golpesDe = (e: Escena) => [...e.senales.filter((q) => q.que === 'golpe').map((q) => q.en), ...e.laminas.flatMap((l) => (l.c.tipo === 'sello' ? [l.ini + 0.13] : l.c.tipo === 'dato' ? [l.ini + 0.82] : [])), ...(e.entra === 'nada' ? [0] : [])];
