import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La ficha da el precio de la botella, aunque el clarete lista un estuche. */
export function vinoVallobera(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre,
    tipo: /clarete|yoana/.test(ruta) ? "rosado" : /blanco|caudalia|pensando|marido/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    formato: "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["vallobera.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Tipo por ficha; fuera packs y lotes.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:pack-|pensando-padre)/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoVallobera(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
