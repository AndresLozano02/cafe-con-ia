// Única fuente de colores, tipografía, tamaños y curvas del video.
import { Easing } from 'remotion';
import ritmo from './ritmo.json';

export const C = {
  tinta: '#14213D', crema: '#F7ECD3', blanco: '#FFFFFF',
  coral: '#FF6B4A', turquesa: '#12A594', cian: '#74F5E5', amarillo: '#FFC93C', azul: '#3E6BFF', rosa: '#FF8FB1', morado: '#8B5CF6',
  cafe: '#5A3220', cafeMedio: '#7B4A2E', cafeClaro: '#C98F5E', espuma: '#FFF3DF',
  pantalla: '#0F1D36', gris: '#7C8A9A', madera: '#A8693F', verde: '#4CAF6D',
} as const;

export const FUENTE = 'Bricolage';
export const FPS = 30;
export const ANCHO = 1080, ALTO = 1920;
export const PULSO = ritmo.pulso; // cuadros por tiempo musical (18 = 100 por minuto); la velocidad del video se cambia en ritmo.json

export const curva = {
  sale: Easing.bezier(0.16, 1, 0.3, 1),
  entra: Easing.bezier(0.7, 0, 0.84, 0),
  ambas: Easing.bezier(0.76, 0, 0.24, 1),
};

/** Ambiente de cada mundo: cielo (CSS), niebla y luces de la escena 3D. */
export interface Ambiente {
  cielo: string; niebla: string; cerca: number; lejos: number;
  sol: string; fuerzaSol: number; alto: string; bajo: string; fuerzaAmb: number;
  oscuro?: boolean;
}
export const AMBIENTES: Record<string, Ambiente> = {
  pradera: { cielo: 'linear-gradient(180deg,#2E86CC 0%,#63B4E6 38%,#A9DDF5 62%)', niebla: '#A9D6EA', cerca: 30, lejos: 92, sol: '#FFF6E0', fuerzaSol: 2.5, alto: '#DFF1FF', bajo: '#9CCB7B', fuerzaAmb: 1.55 },
  ciudad: { cielo: 'linear-gradient(180deg,#141A4A 0%,#3B2E83 42%,#A24D93 66%)', niebla: '#6A3F8E', cerca: 26, lejos: 74, sol: '#FFE6CF', fuerzaSol: 2.25, alto: '#CFC6FF', bajo: '#8A6BB5', fuerzaAmb: 1.5, oscuro: true },
  desierto: { cielo: 'linear-gradient(180deg,#FF8A5C 0%,#FFB36B 36%,#FFE0A3 64%)', niebla: '#FFCB8C', cerca: 32, lejos: 108, sol: '#FFE9C4', fuerzaSol: 2.6, alto: '#FFE8CC', bajo: '#E0A66C', fuerzaAmb: 1.5 },
  cafeteria: { cielo: 'linear-gradient(180deg,#8C4A34 0%,#D98B5F 100%)', niebla: '#D98B5F', cerca: 40, lejos: 90, sol: '#FFE2B8', fuerzaSol: 2.2, alto: '#FFF1DC', bajo: '#C98F5E', fuerzaAmb: 1.6, oscuro: true },
  espacio: { cielo: 'linear-gradient(180deg,#0A0E2E 0%,#27195C 50%,#5A2A86 78%)', niebla: '#2A1C60', cerca: 30, lejos: 90, sol: '#F2EBFF', fuerzaSol: 2.4, alto: '#A9A4FF', bajo: '#5C4A9C', fuerzaAmb: 1.3, oscuro: true },
  servidores: { cielo: 'linear-gradient(180deg,#061426 0%,#0B2A4A 60%,#0F4A6B 100%)', niebla: '#0B2A4A', cerca: 18, lejos: 46, sol: '#D6F4FF', fuerzaSol: 2.0, alto: '#7FDBFF', bajo: '#1C4E73', fuerzaAmb: 1.5, oscuro: true },
  nieve: { cielo: 'linear-gradient(180deg,#5AA3D8 0%,#A8D3EE 45%,#E8F5FC 68%)', niebla: '#DDEFF8', cerca: 22, lejos: 58, sol: '#FFFFFF', fuerzaSol: 2.3, alto: '#F0F9FF', bajo: '#BFD9EA', fuerzaAmb: 1.55 },
  playa: { cielo: 'linear-gradient(180deg,#1FA2D9 0%,#6FD0EE 44%,#FFF0C9 68%)', niebla: '#CFEFF5', cerca: 26, lejos: 70, sol: '#FFF4D6', fuerzaSol: 2.6, alto: '#E3F8FF', bajo: '#F0D9A0', fuerzaAmb: 1.55 },
  teatro: { cielo: 'linear-gradient(180deg,#2A0D1C 0%,#6B1B30 70%)', niebla: '#4A1426', cerca: 30, lejos: 84, sol: '#FFEBCB', fuerzaSol: 2.35, alto: '#FFE6D6', bajo: '#A04A4A', fuerzaAmb: 1.4, oscuro: true },
  oficina: { cielo: 'linear-gradient(180deg,#5FB2E6 0%,#A9D9F4 45%,#EAF6FC 70%)', niebla: '#D5E9F6', cerca: 34, lejos: 78, sol: '#FFF6E6', fuerzaSol: 2.4, alto: '#F1F8FF', bajo: '#D8C3A3', fuerzaAmb: 1.5 },
  escuela: { cielo: 'linear-gradient(180deg,#F2C879 0%,#FBE3B0 100%)', niebla: '#F6DDAE', cerca: 36, lejos: 90, sol: '#FFF1D2', fuerzaSol: 2.25, alto: '#FFF6E2', bajo: '#D9A56B', fuerzaAmb: 1.5 },
};
