import { existsSync, readFileSync } from 'node:fs';

/** La cuenta de Instagram donde se publica. */
export const CUENTA = process.env.INSTAGRAM_ACCOUNT ?? 'mi_cuenta';
/** De esta hora a esta hora el programa de la VM publica solo (igual que en publisher/publicar.py). Después, solo si el dueño lo pide. */
export const SALE = '07:08', TOPE = '10:00';
/** ¿el dueño quiere que salga solo? Lo dice guia/PUBLICACION.txt: "automatica"; cualquier otra cosa (o nada) significa que lo sube a mano. */
export const quiereAuto = () => existsSync('guia/PUBLICACION.txt') && /^autom/i.test(readFileSync('guia/PUBLICACION.txt', 'utf8').trim());
/** Lo que anota el programa de la VM: si tiene clave de Meta y qué pasó hoy. La clave nunca llega aquí. */
export const publicador = () => { try { return JSON.parse(readFileSync('dia/publicador.json', 'utf8')); } catch { return {}; } };
/** ¿De verdad va a salir solo? Hace falta que el dueño lo quiera y que haya clave. */
export const seAutopublica = () => quiereAuto() && publicador().conectado === true;
/** ¿el dueño pidió que hoy no salga? */
export const frenado = () => existsSync('dia/hoy-no.txt') && readFileSync('dia/hoy-no.txt', 'utf8').trim() === hoy();
/** Los dos pasos para mandarle un video al dueño, ya redactados: así el agente no tiene que interpretar nada (ni gastar de más). */
export const dosPasos = (archivo, mensaje) => `PASO 1. Usa la herramienta share_file con path "${archivo}" y name "Café con IA ${hoy()}.mp4". Si no la ves en tu lista, búscala primero. Dar la ruta por escrito no sirve: el dueño no puede abrirla.
PASO 2. Mándale al dueño exactamente este mensaje, sin agregar ni quitar nada:

${mensaje}`;
/** n1 y n1b son la misma noticia. Igual que en src/datos.ts: 'ola' de café al cambiar de noticia, 'corte' seco si sigue la idea. */
export const numeroDe = (id) => Number(String(id).match(/^n(\d)/)?.[1] ?? 0);
export const entradaDe = (es, i) => (i === 0 ? 'nada' : numeroDe(es[i].id) && numeroDe(es[i - 1].id) && numeroDe(es[i].id) !== numeroDe(es[i - 1].id) ? 'ola' : 'corte');
/** Hora de Monterrey (HH:MM). */
export const hora = () => process.env.HORA ?? new Date().toLocaleTimeString('es-MX', { timeZone: 'America/Monterrey', hour: '2-digit', minute: '2-digit', hour12: false });
/** Fecha de hoy en Monterrey (AAAA-MM-DD). */
export const hoy = () => process.env.FECHA ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey' }).format(new Date());
const vivo = (pid) => { try { process.kill(pid, 0); return process.platform !== 'linux' || readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('diario.mjs'); } catch { return false; } };
/** ¿El estado que dejó diario.mjs es de hoy, no ha terminado y su proceso sigue vivo? */
export const enProceso = (e, dia) => !!e && e.fecha === dia && !['listo', 'error'].includes(e.fase) && e.pid !== process.pid && vivo(e.pid);
