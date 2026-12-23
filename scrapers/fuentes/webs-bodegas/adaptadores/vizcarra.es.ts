import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

/** Garnacha, Graciano y Merlot en solitario salen como Vino de la Tierra; el resto, Ribera del Duero. */
export function vinoVizcarra(url: string, nombre: string): ParcialVino {
  const n = /torralvo-gran-reserva/.test(url) ? "Vizcarra Torralvo Gran Reserva"
    : /vizcarra-rosado/.test(url) ? "Vizcarra Rosado"
    : /vizcarra-garnacha/.test(url) ? "Vizcarra Garnacha"
    : nombre;
  return {
    nombre: n,
    // Alejandra es un albillo mayor.
    tipo: /rosado/.test(url) ? "rosado" : /alejandra/.test(url) ? "blanco" : "tinto",
    denominacion: /garnacha|graciano|merlot/.test(url) ? "Vino de la Tierra de Castilla y León" : "D.O. Ribera del Duero",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["vizcarra.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. El rosado salía como «Vizcarra» tinto, Alejandra (blanco) como rosado y el archivo `/vino/` como un vino.",
  rutas: { listados: ["/vinos/"], patronFicha: /\/vino\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  extraerVino: (f) => vinoVizcarra(f.url, f.vino.nombre),
  minimoVinos: 11,
};
export default adaptador;
