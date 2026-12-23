import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Shopify con catas, visitas y colecciones mezcladas; un vino por nombre, con su añada aparte. */
export function vinoScalaDei(url: string, nombre: string): ParcialProducto {
  return {
    nombre: nombre.replace(/\s*\b(?:19|20)\d\d\b/g, "").replace(/\s+/g, " ").trim(),
    tipo: /blanc|massipa/.test(url) ? "blanco" : /pla-dels-angels/.test(url) ? "rosado" : /ranci/.test(url) ? "generoso" : "tinto",
    denominacion: "D.O.Ca. Priorat",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["cellersdescaladei.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Fuera catas, visitas, tarjetas, colecciones y productos internos («virtual», «winery-visit»).",
  rutas: { patronFicha: /\/products\/[a-z0-9-]+$/, excluir: /\/products\/[^?#]*(?:visit|cata-|tarjeta|coleccion|pack|virtual)/ },
  evidenciasMin: 0,
  extraerVino: (f) => vinoScalaDei(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoScalaDei(p.url, p.vino.nombre),
  minimoVinos: 12,
};
export default adaptador;
