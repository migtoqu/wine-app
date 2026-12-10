import type { AdaptadorSitio } from "./tipos.ts";

/** Sommos (Barbastro, Somontano): fichas en `/vinos/<vino>/`; las entradas del blog no son vinos. */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegasommos.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. El genérico tomaba una entrada del blog («Maravilla arquitectónica…») por vino.",
  rutas: { patronFicha: /^https:\/\/www\.bodegasommos\.com\/vinos\/[a-z0-9-]+\/?$/ },
  minimoVinos: 20,
};
export default adaptador;
