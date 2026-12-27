import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La D.O. solo cuando la da la categoría o la ficha: Cava y Utiel-Requena. Los de finca y parcela no la dicen. */
export function vinoChozas(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const cava = /cava/.test(ruta);
  const dosces = /dosces|rose-marine/.test(ruta);
  return {
    nombre: nombre.replace(/\s+[–-]\s+/g, " "),
    ...(ruta === "mudare" ? {} : { tipo: cava ? "espumoso" as const : /rose-marine|cuatro/.test(ruta) ? "rosado" as const : /blanco|tres/.test(ruta) ? "blanco" as const : "tinto" as const }),
    ...(cava ? { denominacion: "D.O. Cava" } : dosces ? { denominacion: "D.O. Utiel-Requena" } : {}),
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["chozascarrascal.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Todo salía como Cava. Fuera el moscatel francés de Montahuc.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /domaine-/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoChozas(p.url, p.vino.nombre),
  minimoVinos: 13,
};

export default adaptador;
