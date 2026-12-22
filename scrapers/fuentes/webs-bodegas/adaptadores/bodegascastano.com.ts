import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Castaño (Yecla). Las fichas acaban en `.html`; `/es/vinos/ecologicos/`, `/castano-premium-/` y
 * `/es/catalogo-de-vinos/` son listados que el genérico guardaba como vinos.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegascastano.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-22. Solo las fichas .html; fuera las páginas de gama. Crawl-delay 30 s.",
  rutas: { patronFicha: /^https:\/\/www\.bodegascastano\.com\/es\/vinos\/(?:[^/?#]+\/)?[^/?#]+\.html$/ },
  minimoVinos: 15,
};
export default adaptador;
