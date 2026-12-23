import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** «Javier Sanz Malcorta añada 2025» → «Javier Sanz Malcorta»; el color, por el vino. */
export function vinoJavierSanz(url: string, nombre: string): ParcialProducto {
  const n = nombre.replace(/\s+(?:añada|varietal|viñedo)\b.*$/i, "").replace(/[.\s]+$/, "");
  const encina = /encina/.test(url);
  return {
    nombre: encina ? `Javier Sanz Paraje La Encina${/rosado/.test(url) ? " Rosado" : ""}` : n,
    tipo: /rosado/.test(url) ? "rosado" : encina || /colorado/.test(url) ? "tinto" : /dulce-de-invierno/.test(url) ? "dulce" : "blanco",
  };
}

/**
 * Javier Sanz (Rueda). La tienda (WooCommerce en `/tienda/`) tiene todos los vinos; las fichas
 * antiguas `/producto/…` los repetían con otro nombre y el color equivocado.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegajaviersanz.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Solo la tienda; un nombre por vino y color corregido (Colorado es tinto).",
  rutas: {
    listados: ["/tienda/"],
    patronFicha: /\/tienda\/producto\/[a-z0-9-]+\/?$/,
    excluir: /\/producto\/(?:pack|caja|cata|bono|clasica|recuperacion)|\/tienda\/bases-/,
  },
  formatoDeUrl: (u) => (/magnum|1500/.test(u) ? "Magnum" : /dulce-de-invierno/.test(u) ? "500 ml" : null),
  evidenciasMin: 0,
  extraerVino: (f) => vinoJavierSanz(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoJavierSanz(p.url, p.vino.nombre),
  minimoVinos: 10,
};
export default adaptador;
