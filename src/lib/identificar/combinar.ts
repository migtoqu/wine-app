// Junta los candidatos de los dos algoritmos del escáner (texto e imagen) en
// una sola lista. Los dos dan un margen amplio (60 vinos) y aquí se suman sus
// puntuaciones: gana el vino al que apuntan los dos, y si uno no ve nada
// (etiqueta ilegible, vino sin foto en el catálogo) decide el otro.
//
//   total = puntuación del texto + PESO_IMAGEN × puntuación de la imagen
//
// La del texto es la evidencia leída (identificar_etiqueta_v4; un nombre
// entero y poco común vale 15-25). La de la imagen es cuánto destaca el
// parecido sobre el resto del catálogo (identificar_por_imagenes; de 0 a
// 0,25). El peso sale del banco de pruebas
// (docs/research/escaner-algoritmos.md, «Versión 4»).

export const PESO_IMAGEN = 60;

export type Candidato = { vino_id: string; puntuacion: number };
export type Via = "texto" | "imagen" | "ambas";

export function combinarCandidatos<T extends Candidato>(
  texto: T[],
  imagen: T[],
  limite = 8,
): (T & { via: Via })[] {
  const porVino = new Map<string, T & { via: Via }>();
  for (const c of texto) porVino.set(c.vino_id, { ...c, via: "texto" });
  for (const c of imagen) {
    const puntos = PESO_IMAGEN * c.puntuacion;
    const ya = porVino.get(c.vino_id);
    porVino.set(
      c.vino_id,
      ya ? { ...ya, puntuacion: ya.puntuacion + puntos, via: "ambas" } : { ...c, puntuacion: puntos, via: "imagen" },
    );
  }
  // sort es estable: a igualdad, el orden de cada lista (texto primero).
  return [...porVino.values()].sort((a, b) => b.puntuacion - a.puntuacion).slice(0, limite);
}
