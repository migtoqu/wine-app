import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const VINOS: [RegExp, string, ParcialProducto["tipo"]][] = [
  [/ancestral-lescala/, "Ancestral L'Escala", "espumoso"],
  [/pell-de-llop-sumoll/, "Pell de Llop Sumoll", "tinto"],
  [/vilosell/, "Vilosell", "tinto"],
  [/syrah-del-moret/, "Syrah del Moret", "tinto"],
  [/llebre/, "Llebre", "tinto"],
  [/geol/, "Geol", "tinto"],
  [/finca-barqueres/, "Finca Barqueres", "tinto"],
  [/serra-del-vent/, "Finca La Serra del Vent", "blanco"],
  [/finca-comabarra/, "Finca Comabarra", "tinto"],
  [/auzells/, "Auzells", "blanco"],
];

/** Como Castell del Remei (misma familia): un producto por añada y formato. */
export function vinoTomasCusine(url: string, _nombre = "", _categorias: string[] = []): ParcialProducto {
  const v = VINOS.find(([re]) => re.test(url));
  return v ? { nombre: `Tomàs Cusiné ${v[1]}`, tipo: v[2], denominacion: "D.O. Costers del Segre" } : { nombre: "" };
}

const adaptador: AdaptadorSitio = {
  dominios: ["tomascusine.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Un vino por nombre con todos sus formatos; fuera estuches y cajas de madera.",
  rutas: { patronFicha: /\/producte\/(?:ancestral|pell-|vilosell|syrah|llebre|geol|finca-|auzells)[a-z0-9-]*\/?$/, excluir: /\/(?:es|en)\/producte?\// },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoTomasCusine(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 9,
};

export default adaptador;
