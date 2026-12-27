import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Las «Selección…» de la tienda son lotes de varios vinos. */
export function vinoReinosa(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: /blanco-crianza/.test(ruta) ? "Marqués de Reinosa Tempranillo Blanco Fermentado en Barrica" : nombre,
    tipo: /blanc[oa]/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["marquesdereinosa.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera los tres lotes.",
  rutas: { patronFicha: /\/vinos\/marques-de-reinosa-[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoReinosa(p.url, p.vino.nombre),
  minimoVinos: 9,
};

export default adaptador;
