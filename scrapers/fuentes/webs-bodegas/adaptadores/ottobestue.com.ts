import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Web propia (Next.js): cada ficha lleva JSON-LD `Product` con el precio por botella. */
export function vinoBestue(url: string, nombre: string): ParcialProducto {
  const n = nombre.replace(/,.*$/, "").replace(/^bestu[ée]\s+/i, "").replace(/\s*\bm[áa]gnum\b/i, "").trim();
  return {
    nombre: `Bestué ${n}`,
    tipo: /calabeso|rosado/.test(url) ? "rosado" : /chardonnay|mielero|gewurz/.test(url) ? "blanco" : "tinto",
    denominacion: "D.O. Somontano",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["ottobestue.com", "bodega-ottobestue.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. La web nueva vende por botella; la tienda anterior daba cajas de 6.",
  rutas: { listados: ["/vinos"], patronFicha: /ottobestue\.com\/vinos\/[a-z0-9-]+\/?$/, excluir: /\/en\// },
  formatoDeUrl: (u) => (/magnum/.test(u) ? "Magnum" : null),
  evidenciasMin: 0,
  extraerVino: (f) => vinoBestue(f.url, f.vino.nombre),
  minimoVinos: 11,
};
export default adaptador;
