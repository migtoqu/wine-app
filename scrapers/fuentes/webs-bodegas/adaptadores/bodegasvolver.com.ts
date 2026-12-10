import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas Volver (Alicante, La Mancha, Almansa y V.T. Castilla). Fichas en `/nuestros-vinos/<vino>/`;
 * `/grupos-de-vinos/` y `/vinos/` son listados. «+ De 50» se escribe con un símbolo que el genérico
 * corta («+) De 50»): es «Más de 50».
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegasvolver.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Solo /nuestros-vinos/; fuera los grupos de vinos y el listado.",
  rutas: { patronFicha: /^https:\/\/bodegasvolver\.com\/nuestros-vinos\/[a-z0-9-]+\/?$/ },
  extraerVino: (f) => (/\/mas-de-50\/?$/.test(f.url) ? { nombre: "Más de 50" } : null),
  minimoVinos: 18,
};
export default adaptador;
