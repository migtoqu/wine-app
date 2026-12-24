import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La tienda vende también Baigorri (con su propia web), conservas y licores. */
export function vinoGranbazan(url: string, nombre: string): ParcialProducto {
  return { nombre, tipo: /extra-brut/.test(url) ? "espumoso" : "blanco", denominacion: "D.O. Rías Baixas" };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasgranbazan.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Los vinos de Baigorri salían como de Granbazán y de Rías Baixas; fuera conservas, licores y bonos.",
  rutas: { patronFicha: /\/producto\/(?:granbazan-|limousin|contrapunto-)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoGranbazan(p.url, p.vino.nombre),
  minimoVinos: 7,
};

export default adaptador;
