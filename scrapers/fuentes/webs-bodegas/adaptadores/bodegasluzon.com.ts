import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas Luzón (Jumilla, D.O. Jumilla). Tienda WooCommerce en `/product/<vino>/`. Vende también
 * packs, estuches, bonos de visita y los Rioja de su bodega hermana (Don Jacobo, Altos de Corral,
 * Los Corrales de Moncalvillo, Vine Roots), que no son de Luzón. Algún nombre lleva un aviso
 * («(sólo reservas hasta…)») que no es parte del vino.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegasluzon.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Precio del h1 (robots.txt veta la Store API). Solo sus vinos: fuera packs, estuches, bonos y experiencias, y los Rioja de Bodegas Corral.",
  fichaHtmlWoo: true,
  rutas: {
    sitemaps: ["/product-sitemap.xml"],
    patronFicha: /^https:\/\/www\.bodegasluzon\.com\/product\/[a-z0-9-]+\/?$/,
    excluir:
      /\/product\/(?:\d+-botellas|pack-|estuche-|bono-|ticket-|[0-9a-f]{13}\/|luzon-(?:exclusive|premium-)?experience|don-jacobo|altos-de-corral|los-corrales|vine-roots)/,
  },
  // El precio va en un h1 de Elementor; la Store API está vetada por robots.txt (`/wp-json/`).
  selectores: { precio: "h1 .woocommerce-Price-amount" },
  evidenciasMin: 1,
  extraerVino: (f) => {
    const nombre = f.vino.nombre.replace(/\s*\(\s*(?:s[oó]lo\s+)?reservas?\b.*$/i, "").trim();
    // Los desalcoholizados no llevan D.O.; el Cava Mina de Oro es D.O. Cava; el resto, Jumilla.
    const desalcoholizado = /desalcoholizado|sin alcohol/i.test(`${f.url} ${nombre}`);
    const denominacion = desalcoholizado ? undefined : /\bcava\b/i.test(`${f.url} ${nombre}`) ? "D.O. Cava" : "D.O. Jumilla";
    return { nombre, ...(denominacion ? { denominacion } : {}) };
  },
  minimoVinos: 18,
};
export default adaptador;
