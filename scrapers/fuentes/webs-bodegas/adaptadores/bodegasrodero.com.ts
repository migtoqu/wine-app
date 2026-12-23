import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

const NOMBRES: [RegExp, string][] = [
  [/9-meses/, "Carmelo Rodero 9 Meses"],
  [/crianza/, "Carmelo Rodero Crianza"],
  [/raza/, "Carmelo Rodero Raza"],
  [/tsm/, "Carmelo Rodero TSM"],
  [/valtarrena/, "Carmelo Rodero Pago de Valtarreña"],
];

/** La web y la tienda escriben distinto el mismo vino («9 meses», «Tsm»): un nombre por ficha. */
export function vinoRodero(url: string, nombre: string): ParcialVino {
  return { nombre: NOMBRES.find(([re]) => re.test(url))?.[1] ?? nombre, tipo: "tinto", denominacion: "D.O. Ribera del Duero" };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasrodero.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Un nombre por vino; «Origen 1991» y «Únicos de Carmelo» son lotes de varias botellas.",
  rutas: {
    listados: ["/nuestros-vinos/"],
    patronFicha: /\/(?:nuestros-vinos|tienda)\/[a-z0-9-]+\/?$/,
    excluir: /\/tienda\/(?:especial-navidad|origen-1991|unicos-de-carmelo)/,
  },
  evidenciasMin: 0,
  extraerVino: (f) => vinoRodero(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoRodero(p.url, p.vino.nombre),
  minimoVinos: 5,
};
export default adaptador;
