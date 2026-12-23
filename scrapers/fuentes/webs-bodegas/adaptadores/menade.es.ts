import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

/** «1,50 L» y «Secala – Menade 1820» (la bodega histórica) van en el nombre del producto. */
export function vinoMenade(url: string, nombre: string): ParcialVino {
  const n = nombre
    .replace(/\bsecala\b(?:\s*[–-]\s*menade 1820)?/i, " ").replace(/\(solera[^)]*\)/i, " ").replace(/\b1,50? ?L\b\.?/i, " ").replace(/\b20\d\d\b/g, " ")
    .replace(/[\s.]+$/, "").replace(/\s+\./g, "").replace(/\s+/g, " ").trim();
  return {
    nombre: /menade/i.test(n) ? n : `Menade ${n}`,
    tipo: /nossa/.test(url) ? "tinto" : /dulce/.test(url) ? "dulce" : "blanco",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["menade.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Mágnum con su vino; blancos que salían como tintos; fuera enoturismo, aceite y vales. robots.txt excluye /wp-json/: se lee la ficha HTML. La web no da la D.O. de cada vino: no se afirma ninguna.",
  rutas: { patronFicha: /\/producto\/(?:zorro-|sobrenatural|adorado|la-mision|nosso|nossa|menade-(?:sauvignon|verdejo)|sauvignon-)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  selectores: { nombre: "h1.product_title", quitar: ".related, .upsells, .elementor-widget-woocommerce-product-related" },
  formatoDeUrl: (url) => (/-15-l|-150-cl/.test(url) ? "Magnum" : null),
  extraerVino: (f) => vinoMenade(f.url, f.vino.nombre),
  minimoVinos: 9,
};

export default adaptador;
