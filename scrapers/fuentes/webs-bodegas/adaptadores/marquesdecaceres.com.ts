import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Marqués de Cáceres (Cenicero, D.O.Ca. Rioja; también vinos en Rueda, Rías Baixas, Valdeorras y
 * Cava). Fichas en `/vinos/<vino>/`; con el presupuesto genérico (40) se quedaban vinos fuera.
 * Antea es un blanco fermentado en barrica (Viura y Tempranillo Blanco), no un tinto.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["marquesdecaceres.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Presupuesto de catálogo; Antea como blanco.",
  rutas: { patronFicha: /^https:\/\/www\.marquesdecaceres\.com\/vinos\/[a-z0-9-]+\/?$/, maxFichas: 60 },
  extraerVino: (f) => (/\/vinos\/antea\/?$/.test(f.url) ? { tipo: "blanco" } : null),
  minimoVinos: 20,
};
export default adaptador;
