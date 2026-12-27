import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El moscatel dulce es de 50 cl y su ficha no da la D.O. */
export function vinoRealRubio(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const n = nombre.replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
  // Al quitar los saltos, el año queda pegado: «Crianza2021».
  const anio = n.match(/(20\d{2})$/)?.[1];
  return {
    nombre: /incitador/.test(ruta) ? "Real Rubio Incitador Espumoso" : /moscatel/.test(ruta) ? "Real Rubio Vino Dulce Mar y Luz" : n.replace(/\s*20\d{2}$/, ""),
    tipo: /incitador/.test(ruta) ? "espumoso" : /moscatel/.test(ruta) ? "dulce" : /rosado/.test(ruta) ? "rosado" : /blanco/.test(ruta) ? "blanco" : "tinto",
    ...(/moscatel/.test(ruta) ? { formato: "50 cl" } : { denominacion: "D.O.Ca. Rioja" }),
    ...(anio ? { anio: Number(anio) } : {}),
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["realrubio.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Títulos partidos con saltos de línea.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoRealRubio(p.url, p.vino.nombre),
  minimoVinos: 13,
};

export default adaptador;
