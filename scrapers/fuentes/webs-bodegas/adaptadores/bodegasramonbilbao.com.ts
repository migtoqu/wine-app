import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Ramón Bilbao (Haro; D.O.Ca. Rioja y D.O. Rueda). Fichas en `/carta-vinos/<vino>/` (y su copia en
 * inglés en `/en/wines/`), listadas en `wine-sitemap.xml`; el genérico solo llegaba a ocho.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegasramonbilbao.com", "bodegasramonbilbao.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Sitemap de vinos; sin la copia en inglés.",
  rutas: {
    sitemaps: ["/wine-sitemap.xml"],
    patronFicha: /^https:\/\/bodegasramonbilbao\.com\/carta-vinos\/[a-z0-9-]+\/?$/,
    maxFichas: 40,
  },
  evidenciasMin: 1,
  // Verdejo y Sauvignon Blanc vienen de su bodega de Rueda; el resto es Rioja.
  extraerVino: (f) => ({
    denominacion: /verdejo|sauvignon/.test(f.url) ? "D.O. Rueda" : "D.O.Ca. Rioja",
  }),
  minimoVinos: 18,
};
export default adaptador;
