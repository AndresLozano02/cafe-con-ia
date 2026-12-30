// Revisa dia/guion.json antes de gastar tiempo en voz y render. Imprime qué corregir. Uso: node scripts/validar.mjs [guion] [--tolera]
// Las reglas de retención salen de guia/RETENCION.md. Con --tolera pasa si solo quedan detalles de estilo: mejor un video con un detalle que ninguno.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { analizar } from './texto.mjs';
import { ACCESORIOS, EN_CABEZA, FORMULAS, GESTOS, MUNDOS, OBJETOS, SENALES } from './piezas.mjs';
import { deColeccion, marcasDe, preparar } from './logos.mjs';
import { hoy } from './comun.mjs';

const tolera = process.argv.includes('--tolera'), ruta = process.argv.slice(2).find((x) => !x.startsWith('--')) ?? 'dia/guion.json', mal = [], leve = [], ojo = []; // mal: rompe el video o la regla de no mentir; leve: de estilo
let g;
try { g = JSON.parse(readFileSync(ruta, 'utf8')); } catch (e) { console.log(`NO PASA\n- ${ruta} no es JSON válido: ${e.message}`); process.exit(1); }
const es = (Array.isArray(g.escenas) ? g.escenas : []).filter((e, i) => { const ok = e && typeof e === 'object' && !Array.isArray(e); if (!ok) mal.push(`La escena ${i + 1} está vacía o mal escrita.`); return ok; });
// Un campo con la forma equivocada tronaría hasta la hora de dibujar: se avisa aquí y se quita para poder revisar lo demás
const TEXTOS = ['id', 'tipo', 'formula', 'mundo', 'titulo', 'voz', 'objeto', 'texto_objeto', 'marca_objeto', 'etiqueta', 'fuente', 'link', 'titulo_original', 'texto', 'antes', 'despues', 'medio', 'resalta', 'fecha', 'color', 'signo', 'marca', 'dato'];
const forma = (q, o) => {
  for (const [k, v] of Object.entries(o)) {
    const debe = TEXTOS.includes(k) ? (typeof v !== 'string' && 'texto entre comillas') : ['numero', 'decimales'].includes(k) ? (!Number.isFinite(v) && 'un número') : ['accesorios', 'marcas', 'puntos', 'tarjetas', 'datos_extra'].includes(k) ? (!Array.isArray(v) && 'una lista [ ]') : ['a', 'b'].includes(k) && (!v || typeof v !== 'object' || Array.isArray(v)) && 'un objeto con texto o marca';
    if (debe) { mal.push(`${q}: "${k}" debe ser ${debe}. Corrígelo o quítalo.`); delete o[k]; }
    else if (['tarjetas', 'datos_extra'].includes(k)) o[k] = v.filter((x, i) => { const ok = x && typeof x === 'object' && !Array.isArray(x), n = `${q}, ${k === 'tarjetas' ? 'tarjeta' : 'dato extra'} ${i + 1}`; if (ok) forma(n, x); else mal.push(`${n}: está vacía o mal escrita.`); return ok; });
    else if (Array.isArray(v)) o[k] = v.filter((x) => { const ok = typeof x === 'string' && x.trim(); if (!ok) mal.push(`${q}: "${k}" lleva solo textos entre comillas.`); return ok; });
    else if (['a', 'b'].includes(k)) forma(`${q}, lado ${k}`, v);
  }
};
g.escenas = es;
es.forEach((e, i) => forma(`Escena ${typeof e.id === 'string' ? e.id : i + 1}`, e));
if (typeof g.descripcion !== 'string') g.descripcion = '';
if (g.sitios && (typeof g.sitios !== 'object' || Object.values(g.sitios).some((x) => typeof x !== 'string'))) { mal.push('sitios: escríbelo así: {"Friend": "friend.com"}.'); delete g.sitios; }
const sinMarcas = (v) => v.replace(/\{[^}]*\}/g, ' ').replace(/\[([^|\]]*)\|[^\]]*\]/g, '$1').replace(/\s+/g, ' ').trim();
const cuenta = (v) => sinMarcas(v).split(' ').filter((w) => /[\p{L}\d]/u.test(w)).length;
const llano = (x) => String(x).toLowerCase().normalize('NFD').replace(/[^a-z0-9$% ]/g, '').replace(/\s+/g, ' ').trim();
const letras = (x) => String(x ?? '').replace(/\*/g, '').length;

// ---------- Estructura ----------
const ORDEN = ['gancho', 'n1', 'n1b', 'n2', 'n3', 'cierre'], TIPO = { gancho: 'gancho', cierre: 'cierre' };
const PALABRAS = { gancho: [7, 16], n1: [16, 30], n1b: [14, 29], n2: [16, 30], n3: [16, 30], cierre: [7, 17] }; // pocas palabras: el dueño pidió que se explique sin prisa
if (es.map((e) => e.id).join() !== ORDEN.join()) mal.push(`Las escenas deben ser, en este orden: ${ORDEN.join(', ')} (n1 cuenta qué pasó, n1b lo explica). Hay: ${es.map((e) => e.id).join(', ')}.`);
if (g.voz && !existsSync(`modelo/voices/${g.voz}.bin`)) mal.push(`No existe la voz ${g.voz}.`);
if (g.velocidad !== undefined && !(g.velocidad >= 0.84 && g.velocidad <= 1.04)) mal.push('velocidad: un número de 0.84 (lento) a 1.04 (rápido), o quítala.');

const TIPOS = ['texto', 'dato', 'marcas', 'titular', 'compara', 'lista', 'sello'], SIGNOS = ['vs', '=', '→', '+'];
const revisaTexto = (q, t, max) => {
  if (typeof t !== 'string' || !t.trim()) { mal.push(`${q}: falta el texto.`); return; }
  if (letras(t) > max) mal.push(`${q}: "${t}" tiene ${letras(t)} letras; máximo ${max}. Entre más corto, más grande se ve.`);
  if (t.replace(/\*/g, '').split(' ').some((w) => w.length > 15)) mal.push(`${q}: tiene una palabra de más de 15 letras y no cabe.`);
  if (![0, 2].includes((t.match(/\*/g) ?? []).length)) mal.push(`${q}: marca una sola parte clave entre asteriscos, así: Robo de chips *de película*.`);
};
const revisaTarjeta = (q, t, fuente) => {
  if (!TIPOS.includes(t?.tipo)) { mal.push(`${q}: tipo "${t?.tipo}" no existe. Hay: ${TIPOS.join(', ')}.`); return; }
  if (t.tipo === 'texto') revisaTexto(q, t.texto, 30);
  if (t.tipo === 'dato') { if (typeof t.numero !== 'number' || !t.texto || t.texto.length > 34) mal.push(`${q}: dato necesita numero (número) y texto de máximo 34 letras.`); else if (`${t.antes ?? ''}${t.numero}${t.despues ?? ''}`.length > 11) mal.push(`${q}: el dato es muy largo; abrévialo (por ejemplo 200 y despues " M").`); }
  if (t.tipo === 'marcas') { if (!Array.isArray(t.marcas) || t.marcas.length < 1 || t.marcas.length > 4) mal.push(`${q}: marcas lleva de 1 a 4 nombres de empresa o producto.`); if (letras(t.texto) > 34) mal.push(`${q}: el texto de abajo, máximo 34 letras.`); }
  if (['marcas', 'compara'].includes(t.tipo) && t.signo && !SIGNOS.includes(t.signo)) mal.push(`${q}: signo solo puede ser ${SIGNOS.join('  ')}.`);
  if (t.tipo === 'titular') {
    if (letras(t.texto) < 18 || letras(t.texto) > 92) mal.push(`${q}: el titular lleva de 18 a 92 letras (tiene ${letras(t.texto)}).`);
    if (!t.medio || llano(t.medio) !== llano(fuente ?? '')) mal.push(`${q}: "medio" debe ser la misma fuente de la noticia (${fuente ?? 'falta fuente'}).`);
    if (!t.resalta || !` ${llano(t.texto)} `.includes(` ${llano(t.resalta)} `)) mal.push(`${q}: "resalta" debe ser un pedazo exacto del titular, para subrayarlo.`);
  }
  if (t.tipo === 'compara') for (const l of ['a', 'b']) { if (!t[l] || (!t[l].texto && !t[l].marca)) mal.push(`${q}: el lado ${l} necesita texto, marca o los dos.`); else if (letras(t[l].texto) > 34) mal.push(`${q}: el lado ${l} tiene ${letras(t[l].texto)} letras; máximo 34.`); }
  if (t.tipo === 'lista' && (!Array.isArray(t.puntos) || t.puntos.length < 2 || t.puntos.length > 3 || t.puntos.some((p) => letras(p) > 28))) mal.push(`${q}: lista lleva 2 o 3 puntos de máximo 28 letras.`);
  if (t.tipo === 'sello' && (!t.texto || letras(t.texto) > 16)) mal.push(`${q}: sello lleva una o dos palabras, máximo 16 letras.`);
};

const mundos = [], objetos = [], usados = [];
es.forEach((e, i) => {
  const q = `Escena ${e.id ?? i + 1}`, noticia = /^n/.test(e.id ?? ''), fuente = e.fuente ?? (e.id === 'n1b' ? es.find((x) => x.id === 'n1')?.fuente : undefined);
  if (e.tipo !== (TIPO[e.id] ?? 'noticia')) mal.push(`${q}: su tipo debe ser "${TIPO[e.id] ?? 'noticia'}".`);
  if (!MUNDOS.includes(e.mundo)) mal.push(`${q}: mundo "${e.mundo}" no existe. Hay: ${MUNDOS.join(', ')}.`);
  revisaTexto(`${q}, titulo`, e.titulo, e.id === 'gancho' ? 26 : 32);
  if (typeof e.titulo === 'string' && !e.titulo.includes('*')) mal.push(`${q}: marca la parte clave del título entre asteriscos.`);
  if (typeof e.voz !== 'string') { mal.push(`${q}: falta voz.`); return; }

  // ---------- Voz ----------
  const dicho = sinMarcas(e.voz), cues = [...e.voz.matchAll(/\{([^}]*)\}/g)].map((m) => m[1].trim()), n = cuenta(e.voz), [a, b] = PALABRAS[e.id] ?? [7, 40];
  if (n < a || n > b) leve.push(`${q}: la voz tiene ${n} palabras; debe tener de ${a} a ${b}.`);
  let an;
  try { an = analizar(e.voz); const roto = an.palabras.find((p) => /[[\]{}|]/.test(p.ver + p.decir)); if (roto) mal.push(`${q}: quedó mal escrita una marca cerca de "${roto.ver}".`); } catch (x) { mal.push(`${q}: ${x.message}`); return; }
  const raro = dicho.match(/[$%&@#*_<>=+/\\^~|"“”]|https?:|\p{Extended_Pictographic}/u);
  if (raro) mal.push(`${q}: la voz trae "${raro[0]}". Escríbelo con palabras (dólares, por ciento, etc.).`);
  if (/[—–]/.test(dicho)) mal.push(`${q}: la voz trae un guion largo; usa coma o punto.`);
  for (const c of cues) if (!GESTOS.includes(c) && !SENALES.includes(c) && !/^ojos:\w+$/.test(c)) mal.push(`${q}: la marca {${c}} no existe. Gestos: ${GESTOS.join(', ')}. Otras: ${SENALES.join(', ')}.`);
  if (cues.filter((c) => GESTOS.includes(c)).length < 2) leve.push(`${q}: pon al menos 2 gestos para que el robot actúe.`);
  if (!GESTOS.includes(cues[0]) || !e.voz.trim().startsWith('{')) mal.push(`${q}: la voz debe empezar con un gesto, por ejemplo {sorpresa}.`);
  const frase = (p) => an.palabras.slice(p, p + 4).map((w) => w.ver).join(' ');
  const cortes = [0, ...an.senales.map((x) => x.antes), an.palabras.length];
  cortes.slice(1).forEach((c, k) => { if (c - cortes[k] > 10) leve.push(`${q}: hay ${c - cortes[k]} palabras seguidas sin ninguna marca desde "${frase(cortes[k])}…"; pon un gesto en medio (máximo 10).`); });

  // ---------- Tarjetas: lo grande de arriba cambia cada 3 o 4 segundos ----------
  const tar = Array.isArray(e.tarjetas) ? e.tarjetas : [], sigue = an.senales.filter((x) => x.que === 'sigue').map((x) => x.antes), min = noticia ? 2 : e.id === 'gancho' ? 1 : 0;
  if (sigue.length !== tar.length) mal.push(`${q}: hay ${tar.length} tarjetas y ${sigue.length} marcas {sigue}; va una {sigue} por cada tarjeta, justo antes de la palabra con la que debe entrar.`);
  if (tar.length < min) mal.push(`${q}: lleva al menos ${min} tarjetas además del título.`);
  if (tar.length > 3) leve.push(`${q}: lleva ${tar.length} tarjetas y no da tiempo de leerlas; deja 2, máximo 3.`);
  tar.forEach((t, k) => { revisaTarjeta(`${q}, tarjeta ${k + 1}`, t, fuente); usados.push(t?.tipo); });
  const saltos = [0, ...sigue, an.palabras.length];
  saltos.slice(1).forEach((c, k) => { const d = c - saltos[k], que = k ? `la tarjeta ${k}` : 'el título'; if (d > 14) leve.push(`${q}: ${que} se queda ${d} palabras (unos ${(d / 2.5).toFixed(0)} segundos) sin cambiar desde "${frase(saltos[k])}…"; mete otra tarjeta (máximo 14 palabras).`); const pocas = noticia ? 6 : 4; if (d < pocas) (d < 3 ? mal : leve).push(`${q}: ${que} solo dura ${d} palabras y no da tiempo de leerla (mínimo ${pocas}).`); });

  // ---------- Objeto, accesorios y logos ----------
  if (e.objeto) {
    if (!OBJETOS.includes(e.objeto)) mal.push(`${q}: objeto "${e.objeto}" no existe. Hay: ${OBJETOS.join(', ')}. Si ninguno sirve, créalo en src/tres/Extra.tsx.`);
    if (!cues.includes('objeto')) mal.push(`${q}: tiene objeto pero la voz no marca {objeto} donde debe aparecer.`);
    else if (an.senales.find((x) => x.que === 'objeto').antes > an.palabras.length * 0.55) leve.push(`${q}: el {objeto} aparece muy tarde; ponlo en la primera mitad.`);
    if (e.objeto === 'logos' && (e.marcas ?? []).length < 2) mal.push(`${q}: el objeto "logos" necesita 2 o 3 nombres en "marcas".`);
    if (e.objeto === 'logo' && !e.marca_objeto && !(e.marcas ?? []).length) mal.push(`${q}: el objeto "logo" necesita "marca_objeto" o "marcas".`);
    if (!(e.id !== 'gancho' && es[0]?.objeto === e.objeto && ['n1', 'n1b'].includes(e.id))) objetos.push(e.objeto); // la noticia principal puede repetir el objeto del gancho
  } else { if (noticia || e.id === 'gancho') mal.push(`${q}: lleva un objeto que la ilustre.`); if (cues.includes('objeto') || cues.includes('accion')) mal.push(`${q}: marca {objeto} o {accion} pero no tiene objeto.`); }
  if (e.marca_objeto && !['telefono', 'laptop', 'letrero', 'chip', 'globo', 'camion', 'camiones', 'logo'].includes(e.objeto)) mal.push(`${q}: marca_objeto solo se ve en telefono, laptop, letrero, chip, globo, camion, camiones y logo.`);
  if (e.texto_objeto && e.texto_objeto.split('/').some((x) => x.trim().length > 16)) mal.push(`${q}: texto_objeto, máximo 16 letras por renglón (separa renglones con /).`);
  const acc = e.accesorios ?? [];
  for (const x of acc) if (!ACCESORIOS.includes(x)) mal.push(`${q}: accesorio "${x}" no existe. Hay: ${ACCESORIOS.join(', ')}.`);
  if (acc.length > 2 || acc.filter((x) => EN_CABEZA.includes(x)).length > 1) mal.push(`${q}: máximo 2 accesorios y solo uno en la cabeza.`);

  // ---------- Reglas de cada parte ----------
  if (e.id === 'gancho') {
    if (!FORMULAS.includes(e.formula)) leve.push(`Gancho: falta "formula"; escoge una de guia/RETENCION.md: ${FORMULAS.join(', ')}.`);
    if (/\b(hola|bienvenid|buen[oa]s (d[ií]as|tardes|noches)|qu[eé] tal|hoy te traigo|en este video|te cuento las|noticias de hoy|caf[eé] con ia)\b/i.test(dicho)) mal.push('Gancho: sin saludo ni presentación. La primera frase ya es la noticia más fuerte.');
    const primera = cuenta(dicho.split(/(?<=[.!?…])\s/)[0] ?? dicho);
    if (primera > 13) leve.push(`Gancho: la primera frase tiene ${primera} palabras; máximo 13, para que se entienda en 3 segundos.`);
    if (an.senales.find((x) => x.que === 'objeto')?.antes > 0) mal.push('Gancho: {objeto} va antes de la primera palabra, para que se vea desde el primer cuadro.');
    if ((e.marcas ?? []).length > 2) mal.push('Gancho: máximo 2 marcas junto al título.');
    // Una marca que todos conocen detiene el dedo: que su logo se vea desde el primer cuadro
    const famosa = (es.find((x) => x.id === 'n1')?.marcas ?? []).find((m) => deColeccion(m));
    if (famosa && !(e.marcas ?? []).length && !e.marca_objeto && !['logo', 'logos'].includes(e.objeto)) ojo.push(`El logo de ${famosa} no se ve en el gancho. Si es una marca que todos conocen, agrega "marcas": ["${famosa}"] a la escena gancho: sale junto al título desde el primer cuadro.`);
  }
  if (noticia) {
    mundos.push(e.mundo);
    if (e.mundo === 'cafeteria') mal.push(`${q}: la cafetería es solo para gancho y cierre.`);
    if (e.id !== 'n1b') {
      if (!e.fuente || e.fuente.length > 26) mal.push(`${q}: falta fuente (nombre del medio, máximo 26 letras).`);
      if (!/^https?:\/\//.test(e.link ?? '')) mal.push(`${q}: falta link de la nota que comprobaste.`);
      if (!Array.isArray(e.marcas)) mal.push(`${q}: falta "marcas": la empresa o producto de la noticia, para poner su logo. Si de verdad no hay ninguna, pon [] y una "etiqueta".`);
      else if (!e.marcas.length && !e.etiqueta) mal.push(`${q}: sin marcas, pon "etiqueta" con el tema en máximo 22 letras.`);
      if ((e.marcas ?? []).length > 3) mal.push(`${q}: máximo 3 marcas.`);
    }
    if (letras(e.etiqueta) > 22) mal.push(`${q}: etiqueta de máximo 22 letras.`);
  }
  if (e.id === 'n1b' && !/\b(como si|es como|como (un|una|tener|pagar|pedir)|imagina|equivale|alcanza para|con eso (pagas|compras)|o sea|es decir|en otras palabras|piensa en)\b/i.test(dicho)) leve.push('Escena n1b: aquí se explica. Usa una comparación de la vida diaria ("es como si…", "imagina que…", "equivale a…") o tradúcelo ("o sea…").');
  if (e.id === 'cierre') {
    if (!/\?/.test(dicho)) mal.push('Cierre: haz una pregunta concreta sobre la noticia, que se conteste en una frase.');
    if (/cu[aá]l te sorprendi[oó]|qu[eé] opinas|qu[eé] te pareci[oó]/i.test(dicho)) leve.push('Cierre: esa pregunta es genérica. Haz una sobre la noticia, que obligue a escoger o a contar algo propio.');
    const pide = ['coment|cu[eé]ntame|d[ií]me', 'gu[aá]rda', 'comp[aá]rte|m[aá]nda|env[ií]a|etiqueta a', 's[ií]gue(me|nos)'].filter((r) => new RegExp(`(^|[^\\p{L}])(${r})`, 'iu').test(dicho)).length;
    if (!pide) mal.push('Cierre: pide UNA cosa: comentar, mandárselo a alguien, guardarlo o seguir la cuenta.');
    if (pide > 2) leve.push(`Cierre: pide ${pide} cosas distintas; deja una, máximo dos.`);
  }
});

// ---------- El video completo ----------
const medios = es.filter((e) => ['n1', 'n2', 'n3'].includes(e.id)).map((e) => llano(e.fuente ?? ''));
if (medios.length > 2 && medios[0] && new Set(medios).size === 1) mal.push('Las 3 noticias citan el mismo medio: en al menos una, comprueba el dato en otro medio y cita ese (fuente, link y descripcion), o cambia la noticia.');
if (new Set(mundos).size !== mundos.length) mal.push('Dos escenas de noticia usan el mismo mundo; cada una va en uno distinto.');
if (new Set(objetos.filter((o) => o !== 'logo')).size !== objetos.filter((o) => o !== 'logo').length) mal.push('Un objeto se repite en dos escenas.');
if (objetos.filter((o) => o === 'logo').length > 2) mal.push('El objeto "logo" sale más de 2 veces; varía.');
if (new Set(usados.filter((t) => t !== 'texto')).size < 3) leve.push(`Usa al menos 3 tipos de tarjeta distintos de "texto" en el video (van: ${[...new Set(usados)].join(', ') || 'ninguno'}).`);
const grandes = es.reduce((s, e) => s + (e.tarjetas ?? []).filter((t) => t?.tipo === 'marcas' || t?.a?.marca || t?.b?.marca).length + (['logo', 'logos'].includes(e.objeto) || e.marca_objeto ? 1 : 0) + (e.id === 'gancho' && (e.marcas ?? []).length ? 1 : 0), 0);
if (marcasDe(g).length && grandes < 3) leve.push(`Los logos salen en grande ${grandes} veces; que sean al menos 3 (tarjeta "marcas" o "compara" con marca, objeto "logo" o "logos", o "marca_objeto").`);
for (const m of await preparar(g).catch(() => [])) ojo.push(g.sitios?.[m] ? `No pude bajar el logo de "${m}" de ${g.sitios[m]}: saldrá un mosaico con su nombre. Está bien así.` : `No tengo el logo de "${m}". Agrega al guion "sitios": {"${m}": "dominio.com"} con su sitio oficial y lo bajo de ahí; si no se puede, sale un mosaico con su nombre. Nunca pongas el de otra empresa.`);
const total = es.reduce((s, e) => s + (typeof e.voz === 'string' ? cuenta(e.voz) : 0), 0);
if (total < 118 || total > 138) leve.push(`El guion completo tiene ${total} palabras; debe tener de 118 a 138 (45 a 55 segundos, sin prisa).`);
// Una frase larga se oye apurada aunque la voz vaya despacio
for (const e of es) if (typeof e.voz === 'string') for (const f of sinMarcas(e.voz).split(/(?<=[.!?…])\s+/)) if (cuenta(f) > 18) leve.push(`Escena ${e.id}: esta frase tiene ${cuenta(f)} palabras y cansa: "${f.trim().split(/\s+/).slice(0, 6).join(' ')}…". Pártela en dos (máximo 18).`);
const d = g.descripcion ?? '', tags = d.match(/#[\p{L}\d_]+/gu) ?? [], linea = d.split('\n')[0];
if (d.length < 80 || d.length > 1500) mal.push(`descripcion: tiene ${d.length} letras; debe tener de 80 a 1500.`);
if (linea.length > 125) leve.push(`descripcion: la primera línea tiene ${linea.length} letras; máximo 125, que es lo que se ve sin tocar "más".`);
if (!d.includes('?')) leve.push('descripcion: termina con la misma pregunta del cierre.');
if (tags.length < 3 || tags.length > 5) mal.push(`descripcion: tiene ${tags.length} hashtags; pon de 3 a 5 (Instagram ya no acepta más de 5).`);
if (/https?:/.test(d)) mal.push('descripcion: sin enlaces (en Instagram no se pueden abrir).');

// Repeticiones con los últimos días
const h = existsSync('historial.json') ? JSON.parse(readFileSync('historial.json', 'utf8')) : [];
const ayer = new Set(h.slice(-3).map((x) => x.objeto)); objetos.filter((o) => !['seguir', 'logo', 'logos'].includes(o) && ayer.has(o)).forEach((o) => ojo.push(`El objeto "${o}" salió ayer; cambia si puedes.`));
const HOY = hoy(), dias = [...new Map(h.filter((x) => x.formula && x.fecha !== HOY).map((x) => [x.fecha, x.formula])).values()].slice(-2);
if (dias.at(-1) && dias.at(-1) === es[0]?.formula) (dias.length > 1 && dias[0] === dias[1] ? leve : ojo).push(`El gancho de ayer también fue de "${dias.at(-1)}"; usa otra fórmula para que no se sienta repetido.`);
let toca; try { toca = JSON.parse(readFileSync('numeros/hoy.json', 'utf8')); } catch {}
if (toca?.fecha === HOY && FORMULAS.includes(es[0]?.formula) && !toca.tocan?.includes(es[0].formula)) ojo.push(`Hoy tocaba un gancho de ${toca.tocan?.join(' o ')} (guia/NUMEROS.md). Déjalo de "${es[0].formula}" solo si ninguna le queda a la noticia.`);

try { execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', '.'], { stdio: 'pipe', windowsHide: true }); } catch (e) { mal.push('El código no compila (revisa src/tres/Extra.tsx):\n  ' + String(e.stdout).trim().split('\n').slice(0, 6).join('\n  ')); }
if (ojo.length) console.log('Avisos:\n- ' + ojo.join('\n- '));
if (mal.length || (leve.length && !tolera)) { console.log('NO PASA\n- ' + [...mal, ...leve].join('\n- ')); process.exit(1); }
console.log(`PASA${leve.length ? ` con ${leve.length} detalles de estilo` : ''}: ${total} palabras, ${usados.length + es.length} tarjetas, mundos ${mundos.join(', ')}, objetos ${objetos.join(', ')}, logos ${marcasDe(g).join(', ')}`);
