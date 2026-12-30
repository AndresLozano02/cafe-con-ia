// Junta las noticias de IA de las últimas horas desde RSS gratuitos y deja una lista corta en dia/noticias.json.
// Uso: node scripts/noticias.mjs [horas=30]
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const HORAS = Number(process.argv[2] ?? 30);
const gn = (q, l) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&${l === 'es' ? 'hl=es-419&gl=MX&ceid=MX:es-419' : 'hl=en-US&gl=US&ceid=US:en'}`;

// peso = qué tanto confiamos en que la fuente traiga una noticia propia y con contexto
const FUENTES = [
  ['TechCrunch', 'https://techcrunch.com/category/artificial-intelligence/feed/', 3],
  ['The Verge', 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', 3],
  ['Ars Technica', 'https://arstechnica.com/ai/feed/', 3],
  ['Wired', 'https://www.wired.com/feed/tag/ai/latest/rss', 2],
  ['MIT Technology Review', 'https://www.technologyreview.com/topic/artificial-intelligence/feed', 2],
  ['VentureBeat', 'https://venturebeat.com/category/ai/feed/', 2],
  ['OpenAI', 'https://openai.com/news/rss.xml', 3],
  ['Google', 'https://blog.google/technology/ai/rss/', 2],
  ['Hugging Face', 'https://huggingface.co/blog/feed.xml', 1],
  ['Xataka', 'https://www.xataka.com/feedburner.xml', 2],
  [null, gn('"inteligencia artificial" when:1d', 'es'), 1],
  [null, gn('(OpenAI OR ChatGPT OR Anthropic OR Claude OR Gemini OR DeepMind) when:1d', 'en'), 1],
  [null, gn('(Nvidia OR "Meta AI" OR xAI OR DeepSeek OR Mistral OR Copilot) AI when:1d', 'en'), 1],
  [null, gn('AI (launches OR unveils OR raises OR acquires OR lawsuit OR study) when:1d', 'en'), 1],
];

const TEMA = /\b(ia|a\.?i\.?|inteligencia artificial|artificial intelligence|openai|chatgpt|gpt|anthropic|claude|gemini|deepmind|nvidia|copilot|llm|deepseek|mistral|xai|grok|llama|qwen|midjourney|sora|robot\w*|humanoid\w*|machine learning|modelos? de lenguaje|chatbot\w*|data ?cent\w+|agentes?|agents?|hugging face)\b/i;
const BASURA = /\b(stock|stocks|shares?|acciones|bolsa|price target|analyst|horóscopo|coupon|cupón|deal of|oferta|podcast|webinar|sponsored|patrocinado|how to watch|best \w+ of 20\d\d|opinion|opinión|editorial)\b/i;

const limpia = (s = '') =>
  s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&#8217;|&#x27;|&apos;/g, "'").replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, ' ').trim();
const campo = (x, t) => limpia(x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i'))?.[1]);

async function leer([nombre, url, peso]) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (lector RSS)' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const xml = await r.text();
    const items = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
    return items.map((x) => {
      const fuente = nombre ?? (campo(x, 'source') || 'Google News');
      let titulo = campo(x, 'title');
      if (!nombre) titulo = titulo.replace(/\s+[-–|]\s+[^-–|]{2,45}$/, '');
      const link = campo(x, 'link') || x.match(/<link[^>]*href="([^"]+)"/i)?.[1] || '';
      const fecha = new Date(campo(x, 'pubDate') || campo(x, 'published') || campo(x, 'updated') || campo(x, 'dc:date'));
      const resumen = nombre ? (campo(x, 'description') || campo(x, 'summary') || campo(x, 'content')).slice(0, 420) : '';
      return { titulo, fuente, link, fecha, resumen, peso };
    });
  } catch (e) {
    console.error(`  sin respuesta: ${nombre ?? 'Google News'} (${e.message})`);
    return [];
  }
}

const VACIAS = new Set('the a an of to in on for and with is are as at by from its it be new how why what this that after over into ai ia de la el los las un una en con por para que del se su al y o más como sobre lanza launches says dice'.split(' '));
const claves = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !VACIAS.has(w)));
const parecido = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n / Math.max(3, Math.min(a.size, b.size)); };

const crudas = (await Promise.all(FUENTES.map(leer))).flat();
const ahora = Date.now();
const vistas = existsSync('historial.json') ? JSON.parse(readFileSync('historial.json', 'utf8')) : [];
const previas = vistas.slice(-40).map((h) => claves(h.titulo));

const buenas = crudas.filter((n) => {
  n.horas = (ahora - n.fecha) / 36e5;
  return n.titulo && n.horas >= -1 && n.horas <= HORAS && TEMA.test(n.titulo + ' ' + n.resumen) && !BASURA.test(n.titulo);
});
buenas.sort((a, b) => b.peso - a.peso || a.horas - b.horas);

// Agrupa la misma historia contada por varios medios: entre más medios, más relevante.
const grupos = [];
for (const n of buenas) {
  const k = claves(n.titulo);
  const g = grupos.find((x) => parecido(k, x.k) >= 0.5);
  if (g) { if (!g.medios.includes(n.fuente)) g.medios.push(n.fuente); if (!g.n.resumen && n.resumen) g.n.resumen = n.resumen; }
  else grupos.push({ n, k, medios: [n.fuente] });
}
const lista = grupos
  .filter((g) => !previas.some((p) => parecido(g.k, p) >= 0.6))
  .map((g) => ({ ...g, puntos: g.n.peso * 2 + Math.min(6, g.medios.length * 1.5) + Math.max(0, 3 - g.n.horas / 10) }))
  .sort((a, b) => b.puntos - a.puntos)
  .slice(0, 45)
  .map((g, i) => ({ id: i + 1, titulo: g.n.titulo, resumen: g.n.resumen, fuente: g.n.fuente, medios: g.medios.length, hace_horas: Math.round(g.n.horas), link: g.n.link }));

mkdirSync('dia', { recursive: true });
writeFileSync('dia/noticias.json', JSON.stringify(lista, null, 1));
console.log(`${crudas.length} notas leídas, ${buenas.length} de IA recientes, ${lista.length} historias distintas -> dia/noticias.json`);
if (lista.length < 5) process.exitCode = 1;
