// Lo que corre el agente (por medio de crear-video.sh): arranca el video de hoy y espera hasta 55 minutos a que termine.
// El contenedor del agente cierra todo lo que un comando deja corriendo. Por eso, si se acaba la espera, se llama otra vez y diario.mjs retoma donde iba.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { VOCES } from './voces.mjs';
import { SALE, TOPE, dosPasos, enProceso, frenado, hora, hoy, quiereAuto, seAutopublica } from './comun.mjs';

process.chdir(path.resolve(import.meta.dirname, '..'));
mkdirSync('dia', { recursive: true });
const HOY = hoy(), t0 = Date.now(), LIMITE = Number(process.env.ESPERA_MIN ?? 55) * 60000, CADA = Number(process.env.CADA_SEG ?? 10) * 1000;
const estado = () => { try { return JSON.parse(readFileSync('dia/estado.json', 'utf8')); } catch { return undefined; } };
const di = (txt, cod) => { console.log(txt); process.exit(cod); };
const arranca = (a) => {
  const fd = openSync(`dia/diario-${HOY}.log`, 'a'), p = spawn(process.execPath, ['scripts/diario.mjs', ...a], { detached: process.platform === 'linux', windowsHide: true, stdio: ['ignore', fd, fd] });
  p.on('exit', () => { p.fin = Date.now(); });
  return p;
};

let desde = Date.now(), p = arranca(process.argv.slice(2)), vueltas = 0;
for (;;) {
  await new Promise((r) => setTimeout(r, CADA));
  const e = estado(), reciente = e?.fecha === HOY && Date.parse(e.actualizado) >= desde;
  if (reciente && e.fase === 'listo') {
    const c = e.carpeta, solo = seAutopublica(), publicado = existsSync(`${c}/publicado.json`) && /"hecho"/.test(readFileSync(`${c}/publicado.json`, 'utf8'));
    const texto = existsSync(`${c}/texto.txt`) ? readFileSync(`${c}/texto.txt`, 'utf8').trim() : '';
    const titulos = JSON.parse(readFileSync(`${c}/guion.json`, 'utf8')).escenas.filter((x) => x.tipo === 'noticia' && x.id !== 'n1b').map((x) => x.titulo.replaceAll('*', '')).join(' · ');
    const aviso = publicado ? 'Este ya está publicado.'
      : !solo ? `${quiereAuto() ? 'No puedo publicarlo yo: falta que conectes la clave de Meta con Claude. ' : ''}Para subirlo tú, guarda el video y copia este texto:`
      : frenado() ? 'Hoy no se publica, como pediste.'
      : hora() < SALE ? `Sale en Instagram a las ${SALE}. Si no te gusta, dime qué cambio o escribe "hoy no".`
      : hora() < TOPE ? 'Sale en Instagram en unos minutos. Si no quieres, escribe "hoy no".'
      : 'Ya pasó la hora de que saliera solo. Si quieres que salga hoy, escríbeme "publícalo ya".';
    const n = (() => { try { return JSON.parse(readFileSync('numeros/hoy.json', 'utf8')); } catch { return undefined; } })(), numeros = n?.fecha === HOY && n.mensaje ? n.mensaje : '';
    const w = (() => { try { return JSON.parse(readFileSync(`${c}/voz.json`, 'utf8')); } catch { return {}; } })();
    const voz = VOCES[w.usada] ? ` Voz de hoy: la ${w.usada}, ${VOCES[w.usada]}.` : VOCES[w.toca] ? ` Salió con la voz de siempre porque la ${w.toca} no se pudo grabar; le toca en el siguiente.` : '';
    const cuerpo = solo || publicado ? [aviso, ...(numeros ? ['', numeros] : [])] : [...(numeros ? [numeros, ''] : []), aviso, '', texto];
    di(`VIDEO LISTO (${e.detalle ?? ''})
video completo: ${c}/video.mp4

Te faltan dos pasos, en este orden:
${dosPasos(`${c}/${solo || publicado ? 'vista' : 'video'}.mp4`, `Listo el video de hoy: ${titulos}.${voz}\n${cuerpo.join('\n')}`)}`, 0);
  }
  if (reciente && e.fase === 'error') di(`NO HAY VIDEO: ${e.detalle}`, 1);
  if (p.fin && !enProceso(e, HOY)) { // murió sin avisar (por ejemplo, por falta de memoria): se levanta y retoma
    if (++vueltas > 2) di('NO HAY VIDEO: el proceso se cortó tres veces seguidas. Detalle en estudio/dia/diario-' + HOY + '.log', 1);
    desde = Date.now(); p = arranca([]);
  }
  if (Date.now() - t0 > LIMITE) di(`SIGUE EN PROCESO (${e?.fase ?? 'empezando'}, ${Math.round((Date.now() - t0) / 60000)} min). Corre sh estudio/crear-video.sh (sin nada más): retoma donde va.`, 2);
}
