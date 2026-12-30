---
name: objeto-3d
description: Crea un objeto 3D nuevo para una noticia de Café con IA cuando ninguno del catálogo la representa. Úsala para agregar piezas en src/tres/Extra.tsx.
---
# Objeto 3D nuevo

Se escribe en `src/tres/Extra.tsx` (es el único archivo de código que puedes cambiar) y se registra en `EXTRA` con un nombre corto en minúsculas. No borres los que ya están.

## Reglas
- Es un componente `React.FC<PU>` que recibe `t` (segundos desde que aparece), `a` (segundos desde `{accion}`; negativo si no ha pasado, `-99` si la escena no la usa) y `texto`.
- El origen está en el piso, al centro. Alto cercano a 3, ancho máximo 2.6. El frente mira hacia +z (la cámara).
- Todo depende solo de `t` y `a`: nada de `Math.random()`, relojes, estados ni `useFrame`. Para azar fijo, `random('semilla')` de remotion.
- Siempre algo se mueve (respira, flota, gira) y `{accion}` cambia algo evidente.
- Estilo maqueta: formas redondeadas y simples, colores de `C` (coral, turquesa, amarillo, azul, tinta, blanco, gris, rosa). De 8 a 40 piezas bastan. Sin caras de personas reales y sin logotipos dibujados a mano: el logo de la empresa ya sale arriba y en las tarjetas.

## Piezas (de `./base`)
`Caja t={[ancho, alto, fondo]} r={redondeo}` · `Bola r` · `Cil a={radio arriba} b={radio abajo} h` · `Cono r h` · `Aro r g={grosor} arco` · `Capsula r l` · `Roca r irregular` · `Extrusion nombre forma g` (con `formaCorazon`, `formaEstrella()`, `formaFlecha`, `formaRayo`) · `Torno nombre perfil={[[radio, altura], ...]}` (piezas de torno, de abajo hacia arriba: botella, campana, sombrero).
Todas aceptan `c` (color), `position`, `rotation`, `scale` y `m={{ luz: true }}` (brilla), `{ emite: 0.3 }`, `{ metal: 0.4, brillo: 0.7 }` (refleja la luz de estudio: en la pieza principal, no en todas, porque tarda más), `{ op: 0.5 }` (transparente), `{ poli: true }` (facetado).
Pantallas con dibujo: `const tex = useLienzo(ancho, alto, (c, w, h) => { ...canvas 2D... }, [dependencias])` y `<Pantalla t={[ancho, alto]} tex={tex} />`; `cabe(c, texto, x, y, anchoMax, tamaño)` escribe centrado sin salirse.
Movimiento (de `../movimiento`): `lim(v, a, b)`, `suave(t, ini, fin)` de 0 a 1, `res(t, 14, 0.6)` resorte con rebote, `loma(t, ini, fin)` sube y baja.
Un robotito: `<Robotito t={t} gesto="baila" color={0} k={0.4} />` de `./Robot`. Muchos ejemplos reales en `src/tres/Utileria.tsx`.

## Ejemplo
```tsx
import { C } from '../tema';
import { loma, suave } from '../movimiento';
import { Bola, Caja, Capsula, Cil } from './base';

/** Perro robot: mueve la cola y salta con {accion}. */
const PerroRobot: React.FC<PU> = ({ t, a }) => {
  const paso = Math.sin(t * 7), salto = a > 0 ? loma(a, 0, 0.6) * 0.9 : 0;
  return (
    <group position={[0, salto, 0]} rotation={[0, -0.6, 0]}>
      <Caja t={[1.9, 0.75, 0.8]} r={0.2} c={C.amarillo} position={[0, 1.25, 0]} />
      {[-0.7, 0.7].flatMap((x) => [-0.28, 0.28].map((z) => <Capsula key={`${x}${z}`} r={0.12} l={0.7} c={C.tinta} position={[x, 0.55, z]} rotation={[0, 0, 0.12 * paso * (x * z > 0 ? 1 : -1)]} />))}
      <Caja t={[0.75, 0.6, 0.62]} r={0.16} c={C.amarillo} position={[1.2, 1.75, 0]} />
      {[-0.16, 0.16].map((z) => <Bola key={z} r={0.08} c="#5BF5FF" m={{ luz: true }} position={[1.58, 1.82, z]} />)}
      <group position={[-0.95, 1.5, 0]} rotation={[0, 0, 0.9 + 0.3 * Math.sin(t * 16) * suave(t, 0.3, 0.8)]}><Cil a={0.05} b={0.09} h={0.7} c={C.tinta} position={[0, 0.35, 0]} /></group>
    </group>
  );
};

export const EXTRA: Record<string, React.FC<PU>> = { perro: PerroRobot };
```

## Comprobar
1. `npx tsc -p .` sin errores.
2. `node scripts/catalogo.mjs objeto:perro` y abre `catalogo/objeto-perro.jpg`: seis momentos, antes y después de `{accion}`. Debe reconocerse de un vistazo, tocar el piso y no tapar al robot.
Si después de dos arreglos no se ve bien, quítalo de `EXTRA` y usa uno del catálogo.
