import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas Hidalgo-La Gitana (Sanlúcar; D.O. Manzanilla y Jerez). Tienda WooCommerce en `/tienda/`:
 * muchas fichas no citan la uva y el genérico descartaba la mitad de los vinos (La Gitana, Pastrana,
 * Napoleón…). Fuera brandis, vermut, estuches y packs de botellas.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegashidalgolagitana.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-09. La web de bodegas.web (lagitana.es) era un dominio aparcado. 8 de 17 vinos con el genérico.",
  rutas: {
    patronFicha: /^https:\/\/bodegashidalgolagitana\.com\/tienda\/[a-z0-9-]+\/?$/,
    excluir: /\/tienda\/(?:[a-z0-9-]*(?:brandy|estuche|botellas|vermut)[a-z0-9-]*|hidalgo-doscientos)\/?$/,
  },
  // La Store API no lleva la ficha del adaptador: se pide también el HTML de cada producto.
  fichaHtmlWoo: true,
  // `patronFicha` ya limita a los vinos de la tienda.
  evidenciasMin: 0,
  // «Wellington VOS 20»: los VOS/VORS son generosos de Jerez aunque la ficha no diga el tipo.
  extraerVino: (f) => (f.vino.tipo == null && /\bvor?s\b/i.test(f.vino.nombre) ? { tipo: "generoso" } : null),
  minimoVinos: 12,
};
export default adaptador;
