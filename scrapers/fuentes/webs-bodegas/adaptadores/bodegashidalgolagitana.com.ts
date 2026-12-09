import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

/**
 * Bodegas Hidalgo-La Gitana (Sanlúcar; D.O. Manzanilla y Jerez). Tienda WooCommerce en `/tienda/`:
 * muchas fichas no citan la uva y el genérico descartaba la mitad de los vinos (La Gitana, Pastrana,
 * Napoleón…). Fuera brandis, vermut, estuches y packs de botellas.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegashidalgolagitana.com"],
  version: 2,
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
  extraerVino: (f) => {
    const p: ParcialVino = {};
    const n = f.vino.nombre;
    // «Wellington VOS 20»: los VOS/VORS son generosos de Jerez aunque la ficha no diga el tipo.
    if (f.vino.tipo == null && /\bvor?s\b/i.test(n)) p.tipo = "generoso";
    // La bodega tiene dos D.O. (Manzanilla y Jerez) y muchas fichas no la citan: amontillados,
    // olorosos, palos cortados, creams, PX y VOS/VORS solo pueden ser de Jerez; las manzanillas,
    // de Sanlúcar. «Las 30» es un blanco de mesa sin fortificar: sin D.O.
    if (/\bmanzanilla\b/i.test(n)) p.denominacion = "D.O. Manzanilla-Sanlúcar de Barrameda";
    else if (/amontillado|oloroso|palo cortado|cream|pedro xim[eé]nez|\bvor?s\b/i.test(n)) p.denominacion = "D.O. Jerez-Xérés-Sherry";
    else if (/\bde mesa\b/i.test(f.texto)) p.denominacion = "Vino de España";
    return Object.keys(p).length ? p : null;
  },
  minimoVinos: 12,
};
export default adaptador;
