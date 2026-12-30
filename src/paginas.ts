/** Parte lo que dice la voz en subtítulos cortos, cortando donde termina una idea para que se lean de un vistazo. */
export interface Pal { t: string; ini: number; fin: number }

/** Estas piden la palabra que sigue: no se quedan colgando al final ("no las / que tú usas" cuesta leerlo). */
const CUELGAN = new Set('a al ante cada con contra cuando de del desde donde dos e el ella en entre es esa ese esta este hasta la las le les lo los más me mi muy ni no nos o para pero por porque que qué se según si sin sobre son su sus te tres tu tus u un una unas unos y ya'.split(' '));
const MAXIMO = 33, IDEAL = 23; // letras por subtítulo

export const paginas = (ps: Pal[]): Pal[][] => {
  const limpia = (k: number) => ps[k].t.toLowerCase().replace(/[^a-záéíóúñü]/g, '');
  const cierra = (k: number) => /[.!?…:]$/.test(ps[k].t), coma = (k: number) => /[,;]$/.test(ps[k].t), hueco = (k: number) => ps[k + 1].ini - ps[k].fin;
  /** Qué tan mal se lee un subtítulo que va de la palabra `a` a la `b`: menos es mejor. */
  const costo = (a: number, b: number) => {
    const n = ps.slice(a, b + 1).reduce((s, p) => s + p.t.length + 1, -1);
    if (n > MAXIMO && b > a) return 1e6;
    let c = ((n - IDEAL) / 9) ** 2;
    if (b === a && !((a === 0 || cierra(a - 1)) && cierra(b))) c += coma(b) ? 0.3 : 1.6; // una palabra suelta se ve como un error
    for (let k = a; k < b; k++) c += cierra(k) ? 1e6 : hueco(k) > 0.3 ? 1.2 : 0; // cada frase empieza en su propio subtítulo
    if (b === ps.length - 1 || cierra(b)) return c;
    if (coma(b)) return c - 1.3;
    return c + (CUELGAN.has(limpia(b)) ? 4 : 0) - (hueco(b) > 0.22 ? 1 : CUELGAN.has(limpia(b + 1)) ? 0.6 : 0);
  };
  // Se prueban todas las formas de partirlo y gana la que mejor se lee
  const mejor = [{ c: 0, de: 0 }];
  for (let b = 0; b < ps.length; b++) {
    let m = { c: Infinity, de: b };
    for (let a = b; a >= Math.max(0, b - 9); a--) { const c = mejor[a].c + costo(a, b); if (c < m.c) m = { c, de: a }; }
    mejor.push(m);
  }
  const r: Pal[][] = [];
  for (let b = ps.length; b > 0; b = mejor[b].de) r.unshift(ps.slice(mejor[b].de, b));
  return r;
};
