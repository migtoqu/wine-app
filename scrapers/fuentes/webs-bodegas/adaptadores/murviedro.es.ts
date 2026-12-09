import { grado } from "./comun.ts";
import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas Murviedro (Requena): Utiel-Requena, Valencia, Alicante, Cava y la gama gallega Santerra.
 * Fichas Woo `/vino/<vino>/` con «ORIGEN: Denominación de Origen Protegida …». Los mágnum repiten
 * el vino (otro nombre: «Sericis Bobal Magnum (1,5L)»); los «spritz» y el «0,0» no son vino.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["murviedro.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-09. Los mágnum salían como vinos aparte y los cócteles «Expresión spritz» como vinos.",
  rutas: {
    sitemaps: ["/product-sitemap.xml"],
    patronFicha: /^https:\/\/murviedro\.es\/vino\/[a-z0-9-]+\/?$/,
    excluir: /\/(?:en|fr|de)\/|\/vino\/[a-z0-9-]*(?:magnum|spritz|murviedro-0-)[a-z0-9-]*\/?$/,
  },
  fichaHtmlWoo: true,
  // «Graduación alcohólica: | 13.5% vol.» va en otro bloque que la etiqueta y el genérico no lo une.
  extraerVino: (f) => {
    const g = f.vino.grado ?? grado(f.$(".post_taxonomy").filter((_, x) => /graduaci/i.test(f.$(x).text())).first().text());
    return g ? { grado: g } : null;
  },
  minimoVinos: 40,
};
export default adaptador;
