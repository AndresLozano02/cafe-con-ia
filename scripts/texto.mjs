// Interpreta el texto de "voz" del guion.
//   {gesto}            señal: se dispara justo cuando empieza la palabra siguiente
//   [mostrar|decir]    el subtítulo muestra lo primero y la voz dice lo segundo
// Las palabras del diccionario se pronuncian bien sin necesidad de marcarlas.

/** Cómo se leen las marcas y siglas en español latino. */
export const DECIR = {
  openai: 'open ei ai', chatgpt: 'chat yi pi ti', gpt: 'yi pi ti', claude: 'claud', anthropic: 'antrópic', gemini: 'yéminai',
  google: 'gúguel', nvidia: 'envidia', microsoft: 'máicrosoft', copilot: 'copáilot', apple: 'ápol', deepseek: 'dip sik',
  deepmind: 'dip maind', meta: 'meta', llama: 'llama', grok: 'groc', xai: 'ex ei ai', mistral: 'mistral', qwen: 'cuén',
  youtube: 'yutub', instagram: 'instagram', whatsapp: 'guátsap', tiktok: 'tik tok', facebook: 'féisbuk', amazon: 'ámazon',
  github: 'guit jab', reddit: 'rédit', spotify: 'espótifai', netflix: 'nétflix', tesla: 'tesla', samsung: 'sámsung',
  sora: 'sora', midjourney: 'mid yurni', perplexity: 'perpléxiti', disney: 'disni', starlink: 'estárlink', spacex: 'espéis ex',
  techcrunch: 'tec cronch', iphone: 'áifon', android: 'ándroid', windows: 'uíndous', siri: 'siri', alexa: 'alexa',
  ia: 'i a', ai: 'ei ai', app: 'ap', apps: 'aps', chip: 'chip', chips: 'chips', gpu: 'ge pe u', gpus: 'ge pe us',
  software: 'sófgüer', hardware: 'járgüer', chatbot: 'chátbot', chatbots: 'chátbots', startup: 'estártap', startups: 'estártaps',
  online: 'onláin', streaming: 'estrímin', prompt: 'prompt', bot: 'bot', bots: 'bots', web: 'güeb', reel: 'ril', post: 'póust',
  eu: 'e u', eeuu: 'estados unidos', ceo: 'si i ou', api: 'a pe i', tv: 'te ve',
};

/** Las voces nuevas adivinan cómo se leen las palabras en inglés y las siglas ("GPT" como "jepeti", "EEUU" como "eu") y a veces se equivocan de acento ("compú").
 *  Aquí va lo que hay que escribirles distinto, con letras del español. Se probó cada una con las tres voces; lo que no está lo leen bien como se escribe normal. */
const NUEVAS = {
  claude: 'klaud', gemini: 'Yéminai', grok: 'grok', compu: 'cómpu', refri: 'réfri', peli: 'péli', disney: 'Disni', eeuu: 'Estados Unidos', chatgpt: 'chat yi pi tí', gpt: 'yi pi tí', ceo: 'si i óu',
  ...Object.fromEntries(['openai', 'anthropic', 'copilot', 'apple', 'xai', 'qwen', 'youtube', 'whatsapp', 'github', 'reddit', 'spotify', 'midjourney', 'starlink', 'spacex', 'iphone', 'android', 'ai',
    'gpus', 'software', 'hardware', 'startup', 'startups', 'streaming', 'web', 'reel', 'api'].map((k) => [k, DECIR[k]])),
};

const quitaSignos = (s) => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

export function analizar(texto) {
  const palabras = [], senales = [];
  const re = /\{([^}]+)\}|([¡¿(«]*)\[([^|\]]+)\|([^\]]+)\]([.,;:!?…)»]*)|([^\s{]+)/gu;
  for (const m of texto.trim().matchAll(re)) {
    if (m[1]) { senales.push({ que: m[1].trim(), antes: palabras.length }); continue; }
    let ver, decir, cola, clave;
    if (m[3]) { ver = m[2] + m[3].trim(); decir = m[4].trim(); cola = m[5]; }
    else {
      const n = quitaSignos(m[6]);
      if (!n) { if (palabras.length) palabras.at(-1).signo ||= ','; continue; } // un guion suelto es una pausa
      const i = m[6].indexOf(n);
      ver = m[6].slice(0, i) + n; cola = m[6].slice(i + n.length);
      clave = n.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      decir = DECIR[clave] ?? n;
    }
    const signo = cola.match(/[.,;:!?…]/)?.[0];
    palabras.push({ ver, signoVer: cola, decir, signo, clave });
  }
  if (!palabras.length) throw new Error('Una escena no tiene texto de voz.');
  if (!/[.!?…]/.test(palabras.at(-1).signo ?? '')) palabras.at(-1).signo = '.';
  return { palabras, senales };
}

/** Una palabra como la necesitan las voces nuevas: "di" es lo que se les escribe, con su puntuación; "oye", cómo tiene que sonar; "marca", si es un nombre o una sigla. */
export function paraNuevas(p) {
  const abre = p.ver.match(/^[^\p{L}\p{N}]+/u)?.[0] ?? '', propia = p.clave && NUEVAS[p.clave];
  const cierra = (p.signoVer ?? '') + (p.signo && !/[.,;:!?…]/.test(p.signoVer ?? '') ? p.signo : '');
  return { di: abre + (propia ?? (p.clave ? p.ver.slice(abre.length) : p.decir)) + cierra, oye: p.decir.toLowerCase(), marca: !p.clave || p.clave in DECIR };
}

/** Une oraciones cortas para que la voz suene continua (el modelo mejora con frases de largo medio). Después de una pregunta corta siempre: junta, "¿Por qué? Al grabar…" se oía como una sola pregunta. */
export function frasesDe(palabras, max = 170) {
  const oraciones = [];
  let a = [];
  for (const p of palabras) { a.push(p); if (/[.!?…]/.test(p.signo ?? '')) { oraciones.push(a); a = []; } }
  if (a.length) oraciones.push(a);
  const largo = (o) => o.reduce((s, p) => s + p.decir.length + 1, 0);
  const out = [];
  for (const o of oraciones) {
    const previa = out.at(-1);
    if (previa && largo(previa) + largo(o) < max && !(previa.at(-1).signo === '?' && largo(o) > 12)) out[out.length - 1] = [...previa, ...o];
    else out.push(o);
  }
  // Una oración larguísima se parte en la coma más cercana al centro.
  return out.flatMap((o) => {
    if (largo(o) < 330) return [o];
    const comas = o.map((p, i) => (p.signo ? i : -1)).filter((i) => i > 1 && i < o.length - 2);
    if (!comas.length) return [o];
    const c = comas.reduce((x, y) => (Math.abs(y - o.length / 2) < Math.abs(x - o.length / 2) ? y : x));
    return [o.slice(0, c + 1), o.slice(c + 1)];
  });
}
