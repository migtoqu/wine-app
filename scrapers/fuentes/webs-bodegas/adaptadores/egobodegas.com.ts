import type { AdaptadorSitio } from "./tipos.ts";

/** Tipo por el nombre: la ficha no lo dice y todos los que no llevan color o Chardonnay son tintos. */
export function tipoEgo(nombre: string): "rosado" | "blanco" | "tinto" {
  if (/rosado/i.test(nombre)) return "rosado";
  if (/blanco|chardonnay/i.test(nombre)) return "blanco";
  return "tinto";
}

/**
 * Ego Bodegas (Jumilla). Fichas en `/vino/<vino>/`. Cada una repite el listado de todos los vinos y el
 * genérico leía «El Goru Rosado» en todas: salían los 20 como rosados. La ficha no dice la D.O.; la
 * pone la de la bodega (Jumilla).
 */
const adaptador: AdaptadorSitio = {
  dominios: ["egobodegas.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-22. Fuera el «Listado de vinos» de cada ficha; tipo por el nombre.",
  fichaHtmlWp: true,
  rutas: {
    sitemaps: ["/vino-sitemap.xml"],
    listados: ["/vinos/"],
    patronFicha: /^https?:\/\/(?:www\.)?egobodegas\.com\/vino\/[a-z0-9-]+\/?$/,
  },
  selectores: { quitar: ".elementor-widget-posts, .elementor-posts-container, h3.elementor-post__title" },
  evidenciasMin: 0,
  extraerVino: (f) => ({ tipo: tipoEgo(f.vino.nombre) }),
  minimoVinos: 18,
};
export default adaptador;
