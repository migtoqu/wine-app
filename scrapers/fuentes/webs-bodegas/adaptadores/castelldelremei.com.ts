import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const VINOS: [RegExp, string, ParcialProducto["tipo"]][] = [
  [/sparkling/, "La Cuvée Sparkling Rosé Zero", "espumoso"],
  [/cava-la-cuvee/, "La Cuvée", "espumoso"],
  [/gotim-bru/, "Gotim Bru", "tinto"],
  [/gotim-blanc/, "Gotim Blanc", "blanco"],
  [/oda-negre/, "Oda Negre", "tinto"],
  [/oda-blanc/, "Oda Blanc", "blanco"],
  [/\/1780/, "1780", "tinto"],
  [/garnatxa-del-castell/, "Alts del Castell", "tinto"],
  [/gran-reserva-blanc/, "Gran Reserva Blanc", "blanco"],
  [/dolc-verema/, "Dolç Verema Tardana", "dulce"],
];

/** Un producto por añada y formato («GOTIM BRU 2022 150cl (MAGNUM)»): un vino por nombre. */
export function vinoCastellRemei(url: string, _nombre = "", _categorias: string[] = []): ParcialProducto {
  const v = VINOS.find(([re]) => re.test(url));
  if (!v) return { nombre: "" };
  const denominacion = /sparkling/.test(url) ? "Vino de España" : /cava-la/.test(url) ? "D.O. Cava" : "D.O. Costers del Segre";
  return { nombre: `Castell del Remei ${v[1]}`, tipo: v[2], denominacion };
}

const adaptador: AdaptadorSitio = {
  dominios: ["castelldelremei.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Un vino por nombre con todos sus formatos; fuera estuches, cajas de madera, libros y vermut.",
  rutas: { patronFicha: /\/producte\/(?:gotim-|oda-|1780|garnatxa-del-|gran-reserva-|dolc-|cava-la-|la-cuvee-)[a-z0-9-]*\/?$/, excluir: /\/(?:es|en)\/producte?\// },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCastellRemei(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 9,
};

export default adaptador;
