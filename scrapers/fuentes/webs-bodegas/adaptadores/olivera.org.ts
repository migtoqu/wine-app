import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Vallbona es Costers del Segre; Can Calopa y Can Gambús (Barcelona, Sabadell), Catalunya. Sin D.O. en la ficha: Únic, Negre de Can Calopa y Vinyes Trobades. */
export function vinoOlivera(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const diario = /cada-dia/.test(ruta);
  const p: ParcialProducto = {
    nombre: nombre.replace(/[’]/g, "'").replace(/\s*\b\d\s?L\b/i, "").replace(/ blanc\s*$/i, " blanco").replace(/ negre\s*$/i, " tinto")
      .replace(/^vi de cada dia/i, "Vino de Cada Día").replace(/^vi dels 50 anys/i, "Vino de los 50 Años").trim(),
    tipo: /^lolivera-reserva/.test(ruta) ? "espumoso" : /rasim/.test(ruta) ? "dulce" : /^airos/.test(ruta) ? "rosado"
      : /negre|tinto|tossudes|naltres|trobades/.test(ruta) || ruta === "vinyes-de-barcelona" ? "tinto" : "blanco",
  };
  if (diario) {
    p.denominacion = "Vino de España";
    p.formato = /3l/.test(ruta) ? "3 litros" : "5 litros";
  } else if (/barcelona|arraona/.test(ruta)) p.denominacion = "D.O. Catalunya";
  else if (!/^unic|can-calopa|trobades/.test(ruta)) p.denominacion = "D.O. Costers del Segre";
  // «50 anys» y «V89» no son añadas.
  if (/50-an|v89/.test(ruta)) p.anio = null;
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["olivera.org"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. L'Olivera Reserva es espumoso y los vinos de Barcelona son D.O. Catalunya; fuera lotes, aceites y regalos.",
  rutas: { patronFicha: /\/(?:ca|es)\/product[eo]\/[a-z0-9-]+\/?$/, excluir: /\/product[eo]\/(?:lot|oli-|aceite|lolivera-eco|llibre|libro|tote|esmorza|desayun|tasta|cata)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoOlivera(p.url, p.vino.nombre),
  minimoVinos: 22,
};

export default adaptador;
