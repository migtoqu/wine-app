import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Castaño (Yecla). PrestaShop: las fichas acaban en `.html`, casi todas bajo `/es/vinos/`; los enlaces
 * llevan `#/1-formato-…`. `/es/vinos/ecologicos/`, `/castano-premium-/` y `/es/catalogo-de-vinos/` son
 * listados que el genérico guardaba como vinos. La tienda vende también packs, visitas y aceite.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegascastano.com"],
  version: 2,
  modo: "completa",
  notas: "Cobertura 2026-12-22. Fichas .html del catálogo paginado; fuera gamas, packs, visitas y aceite. Crawl-delay 30 s.",
  rutas: {
    listados: ["/es/catalogo-de-vinos/", "/es/catalogo-de-vinos/?page=2"],
    patronFicha: /^https:\/\/www\.bodegascastano\.com\/es\/(?:vinos\/(?:[^/?#]+\/)*[^/?#]+|alma-de-casta[^/?#]+|vinos-vertis-ecologico)\.html$/,
    excluir: /pack|estuche|entrada|visita|personalizad|aceite/i,
    canonica: (url) => url.replace(/#.*$/, ""),
  },
  minimoVinos: 15,
};
export default adaptador;
