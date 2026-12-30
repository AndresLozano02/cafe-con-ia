// Lo que CafeConIA puede hacer con la publicación. Publicar lo hace un programa de la VM por la vía oficial de Meta (publisher/publicar.py, revisa cada minuto).
// Aquí solo se pregunta, se frena, se suelta o se pide que salga ya. El agente no tiene la clave y nunca abre Instagram.
//   node scripts/publicacion.mjs          cómo va
//   node scripts/publicacion.mjs aviso    la tarea de las 7:08: espera a que salga y da el mensaje para el dueño
//   node scripts/publicacion.mjs ya       el dueño quiere que salga en este momento: lo pide y espera el resultado
//   node scripts/publicacion.mjs hoy-no   el dueño no quiere publicar hoy (hoy-si lo deshace)
//   node scripts/publicacion.mjs auto-si  desde ahora se publica solo a las 7:08 (auto-no: el dueño lo sube a mano)
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CUENTA, SALE, TOPE, dosPasos, enProceso, frenado, hora, hoy, publicador, quiereAuto, seAutopublica } from './comun.mjs';

process.chdir(path.resolve(import.meta.dirname, '..'));
mkdirSync('dia', { recursive: true });
const HOY = hoy(), que = process.argv[2] ?? 'estado', C = `listo/${HOY}`, NO = 'dia/hoy-no.txt', YA = 'dia/publicar-ya.txt', AVISADO = 'dia/avisado.txt', PERFIL = `https://www.instagram.com/${CUENTA}/`;
const CADA = Number(process.env.CADA_SEG ?? 10) * 1000, LIMITE = Number(process.env.ESPERA_MIN ?? 55) * 60000, ATORADO = Number(process.env.ATORADO_MIN ?? 50) * 60000;
const SIN_CLAVE = 'falta conectar la clave de Meta, y eso lo hace el dueño con Claude';
const lee = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return undefined; } };
const deHoy = (f) => existsSync(f) && readFileSync(f, 'utf8').trim() === HOY;
const di = (txt, cod = 0) => { console.log(txt); process.exit(cod); };
const hay = () => existsSync(`${C}/video.mp4`), publicado = () => { const p = lee(`${C}/publicado.json`); return p?.hecho ? p : undefined; };
const haciendose = () => enProceso(lee('dia/estado.json'), HOY) || lee('dia/pedido.json')?.fecha === HOY;
const titulo = () => (lee(`${C}/guion.json`)?.escenas?.[0]?.titulo ?? 'el video de hoy').replaceAll('*', '');
const mensaje = (txt) => { writeFileSync(AVISADO, HOY); di(`MENSAJE:\n${txt}`); };
/** Le deja al dueño el video completo y el texto, por si prefiere subirlo él. */
const fallo = (motivo) => {
  const txt = `El reel de hoy no se publicó. Motivo: ${motivo}.`;
  if (!hay()) mensaje(txt);
  writeFileSync(AVISADO, HOY);
  di(`NO SALIÓ. Te faltan dos pasos, en este orden:\n${dosPasos(path.resolve(C, 'video.mp4'), `${txt}\nPuedes escribirme "inténtalo otra vez" o subirlo tú con este texto:\n\n${readFileSync(`${C}/texto.txt`, 'utf8').trim()}`)}`);
};

/** Espera lo que haga la VM. Los errores de antes de que el dueño pidiera "ya" no cuentan. */
const espera = async () => {
  const t0 = Date.now(), ya = deHoy(YA), desde = ya ? Math.floor(statSync(YA).mtimeMs / 1000) : 0; let visto = 0;
  for (;;) {
    const p = publicado(), v = publicador(), error = v.fecha === HOY && v.cuando >= desde ? v.error : undefined, tarde = !ya && hora() >= TOPE;
    if (p) mensaje(`Publicado en Instagram: [${titulo()}](${p.link ?? PERFIL})`);
    if (frenado()) di('NO TOCA: el dueño pidió que hoy no se publique. No mandes mensaje.');
    if (error && (v.final || tarde)) fallo(error);
    if (!v.conectado) fallo(SIN_CLAVE);
    if (!hay() && !haciendose()) { const e = lee('dia/estado.json'); mensaje(`Hoy no salió reel: ${e?.fecha === HOY && e.fase === 'error' ? `el video no quedó (${e.detalle})` : 'no hay ningún video listo'}. Si quieres, te hago otro.`); }
    if (tarde && v.fase !== 'subiendo') di('NO TOCA: ya pasó la hora y hoy no sale solo. No mandes mensaje.');
    visto = hay() ? visto || Date.now() : 0;
    if (visto && Date.now() - visto > ATORADO) { writeFileSync(NO, HOY); fallo('el programa que publica no respondió. Avísale a Claude'); } // frenado: si el dueño lo sube a mano, que no salga dos veces
    if (Date.now() - t0 > LIMITE) di('SIGUE ESPERANDO. Corre ahora mismo, con timeout de 3500 segundos: node estudio/scripts/publicacion.mjs aviso', 2);
    await new Promise((r) => setTimeout(r, CADA));
  }
};

const p = publicado(), v = publicador();
switch (que) {
  case 'aviso':
    if (p && deHoy(AVISADO)) di('NO TOCA: el dueño ya sabe que salió. No mandes mensaje.');
    if (!p && !deHoy(YA) && !seAutopublica() && !(quiereAuto() && v.fecha === HOY && v.error)) di('NO TOCA: hoy lo sube el dueño a mano. No mandes mensaje.');
    await espera(); break;
  case 'ya':
    if (p) di(`YA SE PUBLICÓ HOY a las ${p.hecho}: ${p.link ?? PERFIL}. No se publica otra vez.`);
    if (!hay() && !haciendose()) di('NO HAY VIDEO DE HOY para publicar. Pregúntale al dueño si quiere que lo hagas.');
    if (!v.conectado) fallo(SIN_CLAVE);
    rmSync(NO, { force: true }); writeFileSync(YA, HOY);
    await espera(); break;
  case 'hoy-no':
    if (p) di(`YA SE PUBLICÓ HOY a las ${p.hecho}. Dile al dueño que para quitarlo tiene que borrarlo él en Instagram.`);
    rmSync(YA, { force: true }); writeFileSync(NO, HOY);
    di(`Anotado: hoy (${HOY}) no se publica. Mañana sigue normal.`); break;
  case 'hoy-si':
    rmSync(NO, { force: true });
    if (p) di(`YA SE PUBLICÓ HOY a las ${p.hecho}.`);
    if (!seAutopublica() || hora() >= TOPE) di('Listo, pero hoy ya no sale solo. Si el dueño quiere que salga, corre: node estudio/scripts/publicacion.mjs ya');
    di(hora() < SALE ? 'Listo: hoy sale a las 7:08.' : 'Listo: sale en unos minutos. Para avisarle al dueño, corre: node estudio/scripts/publicacion.mjs aviso'); break;
  case 'auto-si': writeFileSync('guia/PUBLICACION.txt', 'automatica\n'); di(`Listo: el video se publica solo a las 7:08${v.conectado ? '.' : `, pero todavía ${SIN_CLAVE}.`}`); break;
  case 'auto-no': rmSync('guia/PUBLICACION.txt', { force: true }); di('Listo: desde ahora el video solo se crea y el dueño lo sube a mano.'); break;
  case 'estado':
    di(`Publicación automática: ${quiereAuto() ? 'encendida' : 'apagada'}${v.conectado ? '' : `, pero ${SIN_CLAVE}`}.
Reel de hoy: ${p ? `publicado a las ${p.hecho}, ${p.link ?? PERFIL}` : frenado() ? 'el dueño pidió que no salga' : hay() ? (v.fecha === HOY && v.fase === 'subiendo' ? 'se está subiendo' : 'listo, sin publicar') : haciendose() ? 'se está haciendo' : 'todavía no hay'}.${!p && v.fecha === HOY && v.error ? `\nÚltimo error: ${v.error}.` : ''}`); break;
  default: di(`No conozco "${que}".`, 1);
}
