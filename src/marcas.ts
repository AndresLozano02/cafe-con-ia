// Logos del día (los junta scripts/logos.mjs). En 2D se usan como imagen; en 3D se dibujan dentro de pantallas, letreros y bloques.
import crudo from './dia/marcas.json';

interface Marca { fondo: string; img?: string }
export const MARCAS = crudo as unknown as Record<string, Marca>;
const imagenes: Record<string, HTMLImageElement> = {};

/** Se espera antes de dibujar el primer cuadro: así ningún logo aparece tarde. */
export const cargaMarcas = () => Promise.all(Object.entries(MARCAS).filter(([, m]) => m.img).map(([n, m]) => new Promise<void>((si, no) => {
  const i = new Image();
  i.onload = () => { imagenes[n] = i; si(); };
  i.onerror = () => no(new Error(`No se pudo leer el logo de ${n}`));
  i.src = m.img!;
})));

/** ¿El fondo es claro? Sirve para escoger tinta encima. */
export const esClaro = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.299 * r + 0.587 * g + 0.114 * b > 0.72; };
export const fondoDe = (n: string) => MARCAS[n]?.fondo ?? '#14213D';

/** Dibuja el mosaico de una marca en un lienzo 2D. Si no hay logo, escribe el nombre. */
export const pintaMarca = (c: CanvasRenderingContext2D, n: string, x: number, y: number, lado: number, radio: number, escribe: (txt: string, x: number, y: number, ancho: number, tam: number) => void) => {
  c.save(); c.beginPath(); c.roundRect(x, y, lado, lado, radio); c.fillStyle = fondoDe(n); c.fill(); c.clip();
  if (imagenes[n]) c.drawImage(imagenes[n], x, y, lado, lado);
  else { c.fillStyle = '#FFFFFF'; const p = n.split(' '), r = p.length > 1 && n.length > 9 ? [p.slice(0, Math.ceil(p.length / 2)).join(' '), p.slice(Math.ceil(p.length / 2)).join(' ')] : [n]; r.forEach((t, i) => escribe(t, x + lado / 2, y + lado / 2 + (i - (r.length - 1) / 2) * lado * 0.26, lado * 0.8, lado * 0.3)); }
  c.restore();
};
