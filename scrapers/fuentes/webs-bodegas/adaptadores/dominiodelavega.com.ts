import type { AdaptadorSitio } from "./tipos.ts";

/** Quita de un nombre de la tienda la añada («'21») y las marcas «, . ECO*» del final. */
export function nombreDominioVega(nombre: string): string {
  return nombre
    .replace(/\s*'\d{2}\b.*$/, "")
    .replace(/[\s,.]*\beco\b\*?\s*$/i, "")
    .replace(/[\s,.]+$/, "")
    .trim();
}

/**
 * Dominio de la Vega (Requena; D.O. Utiel-Requena y Cava). La tienda (`/producto/`, también en
 * `tienda.`) es el catálogo vigente; `/productos/` y `/products/` son el antiguo y su copia en inglés.
 * Los nombres llevan la añada y «, . ECO*»; los mágnum son otro formato del mismo vino.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["dominiodelavega.com"],
  version: 2,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Solo la tienda; nombres sin añada ni «ECO*»; sin mágnum.",
  rutas: {
    patronFicha: /^https:\/\/(?:tienda\.)?dominiodelavega\.com\/producto\/[a-z0-9_-]+\/?$/,
    excluir: /magnum/,
  },
  fichaHtmlWoo: true,
  extraerVino: (f) => {
    const nombre = nombreDominioVega(f.vino.nombre);
    // «Cava …» o «DV …» (su gama de cavas) sin D.O. en la ficha: entre Utiel-Requena y Cava, es Cava.
    if (/^(?:cava|dv)\b/i.test(nombre)) return { nombre, tipo: "espumoso", denominacion: "D.O. Cava" };
    return nombre === f.vino.nombre ? null : { nombre };
  },
  minimoVinos: 12,
};
export default adaptador;
