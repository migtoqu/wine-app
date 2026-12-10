import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Príncipe de Viana (Murchante, D.O. Navarra). Fichas en `/vinos/<vino>/`; cada una lleva un carrusel
 * con los nombres de todos los demás vinos («ROSADO GARNACHA», «EDICIÓN ROSA»…) y el aviso de cookies,
 * que hacían rosados a casi todos y les sumaban uvas ajenas.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["principedeviana.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Sin el carrusel de otros vinos (.ficha-rel) ni el banner de cookies.",
  rutas: { patronFicha: /^https:\/\/www\.principedeviana\.com\/vinos\/[a-z0-9-]+\/?$/ },
  selectores: { quitar: ".ficha-rel, .cmplz-cookiebanner, .premios" },
  evidenciasMin: 1,
  extraerVino: (f) => (/vendimia-tardia/.test(f.url) ? { tipo: "dulce" } : null),
  minimoVinos: 10,
};
export default adaptador;
