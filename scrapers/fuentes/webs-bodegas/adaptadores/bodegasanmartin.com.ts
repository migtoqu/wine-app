import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Todo garnacha y mezclas de San Martín de Unx. */
export function vinoSanMartin(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco|chardonnay/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O. Navarra",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasanmartin.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Tipo por ficha; fuera el vino sin alcohol.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /sin-alcohol/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoSanMartin(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
