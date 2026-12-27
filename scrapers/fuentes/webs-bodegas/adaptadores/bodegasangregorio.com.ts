import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Todas las fichas dicen D.O.P.: Calatayud. */
export function vinoSanGregorio(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco|muela/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O. Calatayud",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasangregorio.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. La Muela es blanco; fuera el lote «Las 75 Vendimias».",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /75-vendimias/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoSanGregorio(p.url, p.vino.nombre),
  minimoVinos: 7,
};

export default adaptador;
