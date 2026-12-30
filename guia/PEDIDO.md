Prepara el guion del reel de hoy de Café con IA siguiendo CLAUDE.md, `guia/RETENCION.md` y `guia/PREFERENCIAS.md` (lo que el dueño ha pedido; manda sobre lo demás).

1. Lee `dia/noticias.json`, `historial.json` (si existe), `guia/RETENCION.md` y `guia/NUMEROS.md` (cómo les ha ido a los reels y qué gancho toca hoy). Escoge 3 noticias que no hayan salido.
2. Comprueba cada una en una página real. De paso anota lo que sirve para explicarla: la cifra, el porqué y a quién le afecta.
3. Escribe cinco ganchos para la noticia principal, al menos tres con las fórmulas que tocan hoy según `guia/NUMEROS.md`. Pásalos por las cuatro preguntas de RETENCION.md y quédate con uno.
4. Mira qué logos hay: `node scripts/logos.mjs` con los nombres de las empresas de hoy.
5. Escribe `dia/guion.json` con la estructura de `guia/ejemplo.json`. Varía la fórmula del gancho, los mundos, los objetos, los accesorios, los tipos de tarjeta y el cierre respecto al ejemplo y a los últimos días.
6. Corre `node scripts/validar.mjs` hasta que diga PASA, luego `node scripts/voz.mjs` hasta que diga RITMO BIEN y `node scripts/cuadros.mjs out/hoja.jpg 0.25`. Abre la hoja, mira cada escena como si fueras alguien que va pasando videos sin sonido y corrige lo que haga falta.
7. Lee la voz completa una vez más, despacio, como alguien que no sabe nada de IA. Donde tengas que regresar a releer, quita palabras o parte la frase, y repite el paso 6.

Nadie te va a contestar preguntas ni a revisar después: decide tú y no dejes pendientes. Termina con cuatro líneas: el gancho y su fórmula, qué noticias quedaron y con qué página comprobaste cada una.
