// Junta los candidatos de las dos vías del escáner (texto e imagen) en una
// sola lista para las tarjetas. Regla, elegida en el banco de pruebas
// (docs/research/escaner-algoritmos.md, «Texto + imagen»):
//   1. Primero, los vinos que salen por las dos vías (en el orden del texto).
//   2. Después, las dos listas intercaladas (1.º de una, 1.º de otra, 2.º…),
//      empezando por el texto si su mejor resultado es claro (puntuación ≥ 3)
//      y por la imagen si no.
// Con 300 fotos de móvil: el vino correcto sale primero el 57 % de las veces
// y entre las 6 primeras tarjetas el 83 % (solo texto: 28 % y 46 %).

export const TEXTO_CLARO = 3;

export type Candidato = { vino_id: string; puntuacion: number };
export type Via = "texto" | "imagen" | "ambas";

export function combinarCandidatos<T extends Candidato>(
  texto: T[],
  imagen: T[],
  limite = 8,
): (T & { via: Via })[] {
  const enImagen = new Set(imagen.map((c) => c.vino_id));
  const out: (T & { via: Via })[] = [];
  const vistos = new Set<string>();
  const meter = (c: T, via: Via) => {
    if (vistos.has(c.vino_id) || out.length >= limite) return;
    vistos.add(c.vino_id);
    out.push({ ...c, via });
  };
  for (const c of texto) if (enImagen.has(c.vino_id)) meter(c, "ambas");
  const textoPrimero = (texto[0]?.puntuacion ?? 0) >= TEXTO_CLARO;
  const [a, b] = textoPrimero ? [texto, imagen] : [imagen, texto];
  const viaA: Via = textoPrimero ? "texto" : "imagen";
  const viaB: Via = textoPrimero ? "imagen" : "texto";
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) meter(a[i], viaA);
    if (b[i]) meter(b[i], viaB);
  }
  return out;
}
