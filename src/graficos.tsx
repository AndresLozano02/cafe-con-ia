// Todo lo que va en 2D encima del 3D: placa con logo, tarjetas que cambian con la voz, subtítulos, fuente y ola de café.
import React, { useMemo } from 'react';
import { AbsoluteFill, Img, useCurrentFrame } from 'remotion';
import { ALTO, AMBIENTES, ANCHO, C, FPS, FUENTE, curva } from './tema';
import { ESCENAS, Escena, PASO, Tarjeta, golpesDe, latidoDe } from './datos';
import { lim, loma, res } from './movimiento';
import { MARCAS, fondoDe } from './marcas';
import { paginas } from './paginas';

const base: React.CSSProperties = { fontFamily: FUENTE, fontWeight: 800, letterSpacing: '-0.02em', fontStretch: '100%' };
let medidor: CanvasRenderingContext2D | null = null;
const mide = (txt: string, tam: number) => { medidor ??= document.createElement('canvas').getContext('2d')!; medidor.font = `800 ${tam}px ${FUENTE}`; return medidor.measureText(txt).width * 0.985; };
/** Tamaño más grande con el que el texto cabe en `max` renglones. */
const acomoda = (txt: string, ancho: number, max: number, tMax: number, tMin: number) => {
  const pal = txt.split(' ');
  for (let k = tMax; k >= tMin; k -= 4) {
    const r: string[][] = [[]];
    for (const p of pal) { const l = r.at(-1)!; if (l.length && mide([...l, p].join(' '), k) > ancho) r.push([p]); else l.push(p); }
    if (r.length <= max && r.every((l) => mide(l.join(' '), k) <= ancho)) return { k, r };
  }
  return { k: tMin, r: [pal] };
};
/** Texto con contorno de calcomanía: se lee sobre cualquier fondo. */
const calco = (oscuro: boolean, k: number): React.CSSProperties => ({ color: oscuro ? '#FFFFFF' : C.tinta, WebkitTextStroke: `${Math.round(k * 0.15)}px ${oscuro ? C.tinta : '#FFFFFF'}`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 10px 14px rgba(10,20,45,0.28))' });

const oscura = (e: Escena) => !!AMBIENTES[e.mundo].oscuro;
/** Entrada de golpe: 2 o 3 propiedades juntas y rebote corto. */
const cae = (u: number, giro = 5, desde = 0.6): React.CSSProperties => { const k = res(u, 17, 0.5); return { transform: `translateY(${(1 - k) * 46}px) scale(${Math.max(0, desde + (1 - desde) * k)}) rotate(${(1 - k) * giro}deg)`, opacity: lim(u * 14) }; };

// ---------- Logos ----------
const Logo: React.FC<{ n: string; lado: number; borde?: number }> = ({ n, lado, borde = Math.round(lado * 0.035) }) => {
  const m = MARCAS[n], pal = n.split(' ');
  return (
    <div style={{ width: lado, height: lado, flexShrink: 0, borderRadius: lado * 0.235, background: fondoDe(n), border: `${borde}px solid #FFF`, overflow: 'hidden', boxShadow: `0 ${lado * 0.06}px ${lado * 0.14}px rgba(8,16,38,0.38)`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
      {m?.img ? <Img src={m.img} style={{ width: '100%', height: '100%', display: 'block' }} /> : <div style={{ ...base, color: '#FFF', textAlign: 'center', lineHeight: 1, fontSize: acomoda(n, lado * 0.8, pal.length > 1 ? 2 : 1, lado * 0.36, 12).k }}>{n}</div>}
    </div>
  );
};
/** Placa de arriba: qué noticia va y de quién se trata, siempre con su logo. */
const Placa: React.FC<{ e: Escena; t: number }> = ({ e, t }) => {
  if (!e.num) return null;
  const k = e.entra === 'ola' ? res(t - 0.3, 15, 0.55) : 1, marcas = (e.marcas ?? []).slice(0, 2), txt = e.etiqueta ?? marcas.join(' y ');
  return (
    <div style={{ position: 'absolute', top: 196, width: '100%', display: 'flex', justifyContent: 'center', transform: `scale(${Math.max(0, k)}) rotate(${(1 - k) * -9}deg)` }}>
      <div style={{ ...base, letterSpacing: 0, fontSize: 42, color: '#FFF', background: C.tinta, borderRadius: 60, padding: `8px ${txt ? 34 : 12}px 8px 8px`, display: 'flex', alignItems: 'center', gap: 16, height: 62, boxShadow: '0 8px 22px rgba(10,20,45,0.32)' }}>
        <span style={{ background: C.turquesa, borderRadius: 40, padding: '0 22px', height: 62, display: 'flex', alignItems: 'center' }}>{e.num} de {e.de}</span>
        {marcas.filter((m) => MARCAS[m]?.img).map((m) => <Logo key={m} n={m} lado={60} borde={0} />)}
        {txt && <span style={{ paddingBottom: 3 }}>{txt}</span>}
      </div>
    </div>
  );
};

// ---------- Tarjetas: lo grande de arriba, cambia con cada {sigue} ----------
type De<K extends Tarjeta['tipo']> = Extract<Tarjeta, { tipo: K }>;
interface PT<K extends Tarjeta['tipo']> { c: De<K>; e: Escena; u: number; /** logos junto al título: al abrir una noticia y, si la marca es conocida, desde el primer cuadro del video */ logos?: string[] }

/** El primer cuadro del video ya trae el título puesto: su reloj va adelantado estos segundos. */
const YA_PUESTO = 0.55;
const Texto: React.FC<PT<'texto'>> = ({ c, e, u, logos = [] }) => {
  const oscuro = oscura(e), limpio = c.texto.replace(/\*/g, ''), gancho = e.tipo === 'gancho', hay = Math.min(logos.length, 2);
  const { k, r } = useMemo(() => acomoda(limpio, hay ? 738 : 980, 2, gancho ? 196 : 164, 60), [limpio, gancho, hay]);
  const fuertes = useMemo(() => { let on = false; return c.texto.split(' ').map((w) => { const abre = w.includes('*') && !on, q = on || abre; if ((w.match(/\*/g) ?? []).length % 2) on = !on; return q; }); }, [c.texto]);
  const tl = c === e.laminas[0].c ? latidoDe(e) : undefined, late = tl === undefined ? 0 : loma(u - YA_PUESTO, tl, tl + 0.42);
  const latido = `scale(${1 + (hay ? 0.045 : 0.075) * late})`;
  let i = 0;
  const texto = (
    <div style={hay ? undefined : { transform: latido }}>
      {r.map((l, a) => (
        <div key={a} style={{ display: 'flex', justifyContent: hay ? 'flex-start' : 'center', gap: k * 0.25, height: k * 1.02 }}>
          {l.map((w, b) => {
            const q = res(u - i * 0.05, 18, 0.62), hot = fuertes[i], lat = hot ? 1 + 0.06 * loma(u, 0.55, 1) : 1; i++; // rebote corto: las palabras vecinas no se llegan a pegar
            return <span key={b} style={{ ...base, ...calco(oscuro, k), ...(hot ? { color: oscuro ? C.amarillo : '#E8472A' } : {}), fontSize: k, lineHeight: 1.02, display: 'inline-block', opacity: lim(q * 3), transform: `translateY(${(1 - q) * 60}px) scale(${Math.max(0, 0.55 + 0.45 * q) * lat}) rotate(${(1 - q) * (b % 2 ? 9 : -9)}deg)`, whiteSpace: 'nowrap' }}>{w}</span>;
          })}
        </div>
      ))}
    </div>
  );
  if (!hay) return texto;
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30, marginTop: 8, transform: latido }}>
      <div style={{ position: 'relative', width: hay > 1 ? 232 : 212, height: hay > 1 ? 232 : 212, flexShrink: 0 }}>
        {logos.slice(0, 2).map((m, j) => <div key={m} style={{ position: 'absolute', left: j * 88, top: j * 88, ...cae(u + 0.06 - j * 0.12, j ? 30 : -30, 0.2) }}><Logo n={m} lado={hay > 1 ? 144 : 212} /></div>)}
      </div>
      {texto}
    </div>
  );
};
const Dato: React.FC<PT<'dato'>> = ({ c: d, e, u }) => {
  const k = res(u, 15, 0.6), n = d.numero * curva.sale(lim(u / 0.8)), oscuro = oscura(e);
  const dec = d.decimales ?? (Number.isInteger(d.numero) ? 0 : 1), pinta = (x: number) => `${d.antes ?? ''}${x.toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${d.despues ?? ''}`;
  const tam = acomoda(pinta(d.numero).replace(/ /g, '\u00a0'), 860, 1, 300, 110).k, chico = acomoda(d.texto.replace(/ /g, '\u00a0'), 860, 1, 70, 38).k;
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ ...base, ...calco(oscuro, tam * 0.8), color: oscuro ? C.amarillo : '#E8472A', fontSize: tam, lineHeight: 0.96, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', transform: `scale(${Math.max(0, k) * (1 + 0.08 * loma(u, 0.82, 1.1))}) rotate(${(1 - k) * -6}deg)` }}>{pinta(n)}</div>
      <div style={{ display: 'inline-block', marginTop: 14, transform: `scale(${Math.max(0, res(u - 0.25, 16, 0.55))})`, ...base, letterSpacing: 0, fontSize: chico, color: '#FFF', background: C.tinta, borderRadius: 28, padding: '8px 34px 14px' }}>{d.texto}</div>
    </div>
  );
};
const Marcas: React.FC<PT<'marcas'>> = ({ c, e, u }) => {
  const n = c.marcas.length, lado = [0, 280, 280, 232, 204][n] ?? 180, oscuro = oscura(e), sep = [0, 0, c.signo ? 150 : 70, c.signo ? 96 : 56, 34][n] ?? 24;
  const nombre = (m: string, max: number, ancho: number) => <span style={{ ...base, ...calco(oscuro, max * 0.7), fontSize: acomoda(m.replace(/ /g, '\u00a0'), ancho, 1, max, 30).k, whiteSpace: 'nowrap', lineHeight: 1.1 }}>{m}</span>;
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: n === 1 ? 'center' : 'flex-start', gap: n === 1 ? 44 : sep }}>
        {c.marcas.map((m, i) => (
          <React.Fragment key={m}>
            {i > 0 && c.signo && <div style={{ width: 0, height: lado, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}><Signo s={c.signo} u={u - 0.16 * i - 0.1} k={n > 2 ? 0.72 : 1} /></div>}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, width: n === 1 ? undefined : lado, ...cae(u - i * 0.13, i % 2 ? 24 : -24, 0.2) }}>
              <div style={{ transform: `rotate(${i % 2 ? 1.8 : -1.8}deg)` }}><Logo n={m} lado={lado} /></div>
              {n > 1 && nombre(m, 54, lado + (n > 2 ? 24 : 90))}
            </div>
          </React.Fragment>
        ))}
        {n === 1 && <div style={cae(u - 0.12, 6)}>{nombre(c.marcas[0], 150, 600)}</div>}
      </div>
      {c.texto && <Cinta txt={c.texto} u={u - 0.3} />}
    </div>
  );
};
const Cinta: React.FC<{ txt: string; u: number }> = ({ txt, u }) => <div style={{ display: 'inline-block', marginTop: 18, ...cae(u, -4), ...base, letterSpacing: 0, fontSize: acomoda(txt.replace(/ /g, '\u00a0'), 860, 1, 62, 38).k, color: '#FFF', background: C.tinta, borderRadius: 28, padding: '8px 34px 14px', whiteSpace: 'nowrap' }}>{txt}</div>;
const Signo: React.FC<{ s: string; u: number; k?: number }> = ({ s, u, k = 1 }) => (
  <div style={{ width: 124 * k, height: 124 * k, flexShrink: 0, borderRadius: '50%', background: C.amarillo, border: `${8 * k}px solid #FFF`, boxShadow: '0 10px 24px rgba(8,16,38,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${Math.max(0, res(u, 18, 0.45))}) rotate(${(1 - res(u, 14, 0.6)) * 160 - 6}deg)` }}>
    {s === '→' ? <svg width={74 * k} height={74 * k} viewBox="0 0 24 24"><path d="M3 12h16M12.5 5.5 19 12l-6.500 6.500" fill="none" stroke={C.tinta} strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" /></svg>
      : s === '=' ? <svg width={74 * k} height={74 * k} viewBox="0 0 24 24"><path d="M4 8.500h16M4 15.500h16" stroke={C.tinta} strokeWidth={4.4} strokeLinecap="round" /></svg>
        : s === '+' ? <svg width={74 * k} height={74 * k} viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" stroke={C.tinta} strokeWidth={4.6} strokeLinecap="round" /></svg>
          : <span style={{ ...base, fontSize: 60 * k, color: C.tinta, paddingBottom: 5 * k }}>{s.toUpperCase()}</span>}
  </div>
);
/** Titular del medio, con la frase clave subrayada como con marcatextos. */
const Titular: React.FC<PT<'titular'>> = ({ c, u }) => {
  const { k, r } = useMemo(() => acomoda(c.texto, 850, 3, 78, 44), [c.texto]);
  const pal = c.texto.split(' '), llano = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}$%]/gu, ''), marca = (c.resalta ?? '').split(' ').map(llano).filter(Boolean);
  const en = marca.length ? pal.findIndex((_, i) => marca.every((m, j) => llano(pal[i + j] ?? '') === m)) : -1;
  let i = 0;
  return (
    <div style={{ display: 'flex', justifyContent: 'center', ...cae(u, -7, 0.7) }}>
      <div style={{ width: 950, boxSizing: 'border-box', background: '#FFF', borderRadius: 40, padding: '26px 48px 38px', transform: 'rotate(-1.3deg)', boxShadow: '0 22px 50px rgba(8,16,38,0.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, borderBottom: '4px solid #E4E8F0', paddingBottom: 14, marginBottom: 18 }}>
          <span style={{ width: 24, height: 24, borderRadius: 7, background: C.coral }} />
          <span style={{ ...base, letterSpacing: 0, fontSize: 42, color: C.tinta }}>{c.medio}</span>
          {c.fecha && <span style={{ ...base, letterSpacing: 0, fontWeight: 600, fontSize: 34, color: C.gris, marginLeft: 'auto' }}>{c.fecha}</span>}
        </div>
        {r.map((l, a) => (
          <div key={a} style={{ ...base, letterSpacing: '-0.015em', fontSize: k, lineHeight: 1.17, color: C.tinta, whiteSpace: 'nowrap' }}>
            {l.map((w, b) => { const j = i++, on = en >= 0 && j >= en && j < en + marca.length, p = on ? lim((u - PASO.subraya) * (marca.length / 0.8) - (j - en)) * 100 : 0; return <span key={b} style={on ? { background: `linear-gradient(90deg, #FFDC55 ${p}%, transparent ${p}%)`, borderRadius: 8, padding: '0 3px' } : { padding: '0 3px' }}>{w}{b < l.length - 1 ? ' ' : ''}</span>; })}
          </div>
        ))}
      </div>
    </div>
  );
};
const Compara: React.FC<PT<'compara'>> = ({ c, u }) => {
  const panel = (l: { texto?: string; marca?: string }, fondo: string, d: number, dir: number) => {
    const t = l.texto ?? l.marca ?? '', una = l.marca && mide(t, 46) <= 396, { k, r } = acomoda(una ? t.replace(/ /g, '\u00a0') : t, 396, l.marca ? 2 : 3, l.marca ? 66 : 96, 36), q = res(u - d, 16, 0.55);
    return (
      <div style={{ width: 468, height: 372, boxSizing: 'border-box', background: fondo, border: '9px solid #FFF', borderRadius: 46, boxShadow: '0 18px 40px rgba(8,16,38,0.38)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, transform: `translateX(${(1 - q) * dir * 620}px) rotate(${dir * -1.6}deg)` }}>
        {l.marca && <Logo n={l.marca} lado={188} />}
        <div>{r.map((x, i) => <div key={i} style={{ ...base, fontSize: k, lineHeight: 1.04, color: '#FFF', textAlign: 'center', whiteSpace: 'nowrap' }}>{x.join(' ')}</div>)}</div>
      </div>
    );
  };
  return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 28 }}>{panel(c.a, C.azul, 0, -1)}<div style={{ width: 0, display: 'flex', justifyContent: 'center', zIndex: 2 }}><Signo s={c.signo ?? 'vs'} u={u - PASO.signo} /></div>{panel(c.b, '#E8472A', PASO.segundo, 1)}</div>;
};
const Lista: React.FC<PT<'lista'>> = ({ c, u }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
    {c.puntos.map((x) => x.replace(/^\s*\d+\s*[.):-]\s+/, '')).map((p, i) => {
      const q = res(u - i * PASO.lista, 16, 0.55);
      return (
        <div key={i} style={{ width: 880, boxSizing: 'border-box', height: 118, background: '#FFF', borderRadius: 34, padding: '0 36px 0 18px', display: 'flex', alignItems: 'center', gap: 26, boxShadow: '0 12px 28px rgba(8,16,38,0.32)', opacity: lim((u - i * PASO.lista) * 12), transform: `translateX(${(1 - q) * (i % 2 ? 260 : -260)}px) rotate(${(1 - q) * (i % 2 ? 5 : -5)}deg)` }}>
          <span style={{ width: 84, height: 84, borderRadius: 24, background: [C.coral, C.turquesa, C.azul][i % 3], color: '#FFF', display: 'flex', alignItems: 'center', justifyContent: 'center', ...base, fontSize: 60, paddingBottom: 4, boxSizing: 'border-box' }}>{i + 1}</span>
          <span style={{ ...base, letterSpacing: '-0.01em', fontSize: acomoda(p.replace(/ /g, '\u00a0'), 690, 1, 66, 38).k, color: C.tinta, whiteSpace: 'nowrap', paddingBottom: 5 }}>{p}</span>
        </div>
      );
    })}
  </div>
);
/** Sello de goma: cae de lejos y hace temblar todo. */
const Sello: React.FC<PT<'sello'>> = ({ c, u }) => {
  const col = c.color === 'verde' ? '#0E9F6E' : c.color === 'amarillo' ? '#E59A00' : '#E02D2D', { k, r } = acomoda(c.texto.toUpperCase(), 820, 2, 190, 80), z = 1 + 1.5 * (1 - curva.entra(lim(u / 0.13)));
  return (
    <div style={{ display: 'flex', justifyContent: 'center', opacity: lim(u * 18), transform: `scale(${z * (1 - 0.06 * loma(u, 0.13, 0.32))}) rotate(-6deg)`, marginTop: 26 }}>
      <div style={{ background: '#FFF', borderRadius: 40, padding: 14, boxShadow: '0 20px 46px rgba(8,16,38,0.42)' }}>
        <div style={{ border: `13px solid ${col}`, borderRadius: 30, padding: '12px 46px 24px' }}>{r.map((l, i) => <div key={i} style={{ ...base, letterSpacing: '0.01em', fontSize: k, lineHeight: 1.0, color: col, whiteSpace: 'nowrap', textAlign: 'center' }}>{l.join(' ')}</div>)}</div>
      </div>
    </div>
  );
};
const Carta: React.FC<{ c: Tarjeta; e: Escena; u: number; logos?: string[] }> = ({ c, e, u, logos }) => {
  switch (c.tipo) {
    case 'texto': return <Texto c={c} e={e} u={u} logos={logos} />;
    case 'dato': return <Dato c={c} e={e} u={u} />;
    case 'marcas': return <Marcas c={c} e={e} u={u} />;
    case 'titular': return <Titular c={c} e={e} u={u} />;
    case 'compara': return <Compara c={c} e={e} u={u} />;
    case 'lista': return <Lista c={c} e={e} u={u} />;
    case 'sello': return <Sello c={c} e={e} u={u} />;
  }
};

const Subtitulos: React.FC<{ e: Escena; t: number }> = ({ e, t }) => {
  const pags = useMemo(() => paginas(e.palabras), [e]);
  // El primer cuadro es la portada: ya lleva subtítulo aunque la voz empiece un instante después
  const i = Math.max(pags.findLastIndex((p) => t >= p[0].ini - 0.07), e.entra === 'nada' ? 0 : -1);
  if (i < 0) return null;
  const p = pags[i], fin = pags[i + 1]?.[0].ini ?? p.at(-1)!.fin + 0.55;
  if (t > fin) return null;
  const k = e.entra === 'nada' && i === 0 ? 1 : res(t - p[0].ini + 0.07, 17, 0.6), largo = p.reduce((n, x) => n + x.t.length + 1, 0);
  // Si no cabe en un renglón se parte por la mitad, para que no quede una palabra sola abajo
  const tam = largo > 24 ? 60 : 68, anchos = p.map((w) => mide(w.t, tam) * 1.015), total = anchos.reduce((a, b) => a + b, 0) + 20 * (p.length - 1);
  let corte = -1, ancho = 1e4;
  if (total > 852) for (let j = 1, izq = 0; j < p.length; j++) { izq += anchos[j - 1] + 20; const peor = Math.max(izq - 20, total - izq); if (peor < ancho) { ancho = peor; corte = j; } }
  return (
    <div style={{ position: 'absolute', top: 1398, height: 190, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ ...base, letterSpacing: '-0.01em', fontSize: tam, lineHeight: 1.12, color: '#FFF', background: C.tinta, borderRadius: 34, padding: '18px 40px 24px', maxWidth: 940, ...(corte > 0 ? { width: Math.min(940, ancho + 104), boxSizing: 'border-box' } : {}), display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 20, transform: `scale(${0.82 + 0.18 * k}) translateY(${(1 - k) * 26}px)`, opacity: lim(k * 2.4), boxShadow: '0 14px 34px rgba(8,16,38,0.35)' }}>
        {p.map((w, j) => { const on = t >= w.ini - 0.03 && t < (p[j + 1]?.ini ?? fin) - 0.03; return <React.Fragment key={j}>{j === corte && <span style={{ flexBasis: '100%', height: 0 }} />}<span style={{ color: on ? C.amarillo : '#FFF', transform: `scale(${on ? 1 + Math.min(0.05, 0.4 / w.t.length) : 1})`, display: 'inline-block' }}>{w.t}</span></React.Fragment>; })}
      </div>
    </div>
  );
};
const Fuente: React.FC<{ e: Escena; t: number }> = ({ e, t }) => (e.fuente ? (
  <div style={{ position: 'absolute', top: 1604, width: '100%', textAlign: 'center', opacity: lim((t - 0.5) * 4) * 0.95 }}>
    <span style={{ ...base, fontWeight: 600, letterSpacing: 0, fontSize: 31, color: '#FFF', background: 'rgba(16,28,56,0.55)', borderRadius: 30, padding: '7px 24px 9px' }}>Fuente: {e.fuente}</span>
  </div>
) : null);

export const Graficos: React.FC<{ e: Escena; f: number }> = ({ e, f }) => {
  const t = f / FPS, i = Math.max(0, e.laminas.findLastIndex((l) => t >= l.ini)), l = e.laminas[i];
  // El primer cuadro del video ya trae el texto puesto; después de la ola espera a que se vea
  const u = i ? t - l.ini : e.entra === 'nada' ? t + YA_PUESTO : e.entra === 'ola' ? t - 0.2 : t + 0.05;
  const tiembla = golpesDe(e).reduce((m, x) => (t >= x ? Math.max(m, 16 * Math.exp(-(t - x) * 9)) : m), 0);
  return (
    <AbsoluteFill style={{ transform: `translate(${tiembla * Math.sin(t * 95)}px, ${tiembla * Math.sin(t * 73 + 1)}px)` }}>
      <Placa e={e} t={t} />
      {u > 0 && <div key={i} style={{ position: 'absolute', top: e.num ? 296 : 262, width: '100%' }}><Carta c={l.c} e={e} u={u} logos={i === 0 && (e.tipo === 'gancho' || /^n\d$/.test(e.id)) ? (e.marcas ?? []).filter((m) => MARCAS[m]?.img) : undefined} /></div>}
      <Subtitulos e={e} t={t} />
      <Fuente e={e} t={t} />
    </AbsoluteFill>
  );
};

// ---------- Ola de café entre escenas: sube, tapa el corte y se va por arriba ----------
const orilla = (y: number, f: number, amp: number, fase: number) => Array.from({ length: 28 }).map((_, i) => { const x = (i / 27) * (ANCHO + 80) - 40; return `${x.toFixed(0)},${(y + amp * Math.sin(x * 0.0075 + f * 0.42 + fase) + amp * 0.45 * Math.sin(x * 0.017 - f * 0.31 + fase)).toFixed(1)}`; });
export const OlaDeCafe: React.FC = () => {
  const f = useCurrentFrame();
  const corte = ESCENAS.filter((e) => e.entra === 'ola').map((e) => e.desde).find((d) => f >= d - 10 && f <= d + 12);
  if (corte === undefined) return null;
  const u = f - corte;
  const arriba = u < 0 ? ALTO + 160 - (ALTO + 460) * curva.ambas(lim((u + 10) / 10)) : -300;
  const abajo = u < 1 ? ALTO + 300 : ALTO + 200 - (ALTO + 560) * curva.ambas(lim((u - 1) / 11));
  const capa = (da: number, db: number, fase: number, relleno: string) => <path d={`M${orilla(arriba + da, f, 34, fase).join(' L')} L${orilla(abajo + db, f, 34, fase + 1.4).reverse().join(' L')} Z`} fill={relleno} />;
  return (
    <AbsoluteFill>
      <svg width={ANCHO} height={ALTO}>
        <defs><linearGradient id="cafe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8A5432" /><stop offset="1" stopColor="#4C2917" /></linearGradient></defs>
        {capa(-64, 64, 0, '#FFF3DF')}{capa(-26, 26, 0.9, '#D9A877')}{capa(14, -14, 1.7, 'url(#cafe)')}
        {Array.from({ length: 16 }).map((_, i) => { const y = arriba + 90 + ((i * 197) % Math.max(200, abajo - arriba - 180)); return y < abajo - 60 ? <circle key={i} cx={(i * 263) % ANCHO} cy={y - ((f * 9) % 60)} r={9 + (i % 4) * 7} fill="#C98F5E" opacity={0.42} /> : null; })}
      </svg>
    </AbsoluteFill>
  );
};
