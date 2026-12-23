import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

/** Los nombres de la web van sin marca («Crianza», «Reserva»): se antepone «Enate». Todo es Somontano. */
export function vinoEnate(url: string, nombre: string): ParcialVino {
  const n = nombre.replace(/^enate\s+/i, "").replace(/\s*\(.*$/, "").trim();
  const tipo = /dulce/i.test(n) ? "dulce" : /chardonnay|gew/i.test(n) ? "blanco" : /^rosado/i.test(n) ? "rosado" : "tinto";
  return { nombre: `Enate ${n}`, tipo, denominacion: "D.O. Somontano" };
}

const adaptador: AdaptadorSitio = {
  dominios: ["enate.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Vinos sin marca en el nombre; fuera preventas, maletines, estuches y lotes, que repetían vinos con precio de caja.",
  rutas: {
    patronFicha: /\/tienda\/[a-z0-9_-]+\/?$/,
    excluir: /\/tienda\/[^?#]*(?:preventa|maletin|pack|estuche|solidario|cabernets-de-enate|coleccion|varietales|club|cata|caja|visita|experiencias|panuelo|regalo|especiales|bundle|vinos\/|edicion|wanatop|gewurztraminer-2017)/,
  },
  evidenciasMin: 0,
  extraerVino: (f) => vinoEnate(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoEnate(p.url, p.vino.nombre),
  minimoVinos: 14,
};
export default adaptador;
