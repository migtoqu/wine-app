import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La D.O. está en la ruta: Rioja, Ribera del Duero o, los blancos, Rueda. */
export function vinoCopaboca(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const tipo = /\/blancos\//.test(url) ? "blanco" as const : /\/rosados\//.test(url) ? "rosado" as const : "tinto" as const;
  return {
    nombre,
    tipo,
    denominacion: tipo === "blanco" ? "D.O. Rueda" : /ribera$/.test(ruta) ? "D.O. Ribera del Duero" : "D.O.Ca. Rioja",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["copaboca.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Varias D.O. con la misma marca.",
  rutas: { patronFicha: /\/tienda\/(?:tintos|blancos|rosados)\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCopaboca(p.url, p.vino.nombre),
  minimoVinos: 13,
};

export default adaptador;
