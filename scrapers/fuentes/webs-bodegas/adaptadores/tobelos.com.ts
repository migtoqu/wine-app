import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El precio «desde» es el de la botella normal. */
export function vinoTobelos(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco|506m|quinones/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    formato: "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["tobelos.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. 506m y Los Quiñones son blancos. Fuera el champán Bernard Lonclas.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /bernard-lonclas/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoTobelos(p.url, p.vino.nombre),
  minimoVinos: 11,
};

export default adaptador;
