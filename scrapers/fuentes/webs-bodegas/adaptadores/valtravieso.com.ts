import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La presentación más barata de cada ficha (el precio «desde»): la tienda no la llama «formato». */
const PRESENTACION: [RegExp, string][] = [
  [/valtravieso-07/, "50 cl"],
  [/nogara-8meses/, "Caja 6 botellas"],
  [/valdebolas|vino-finca|finca-santa-maria|atalaya/, "Magnum"],
  [/cerro-cerezo|perillana|valtravieso-0[56]|vinas-viejas|muniadona|pie-firme|mil-cantos|las-mamblas/, "Estuche 3 botellas"],
];

/** La D.O. es la que cada ficha pone junto al precio: elabora también en Arlanza, Rueda, Jumilla y Ribera del Júcar. */
export function vinoValtravieso(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: /^el-manifiesto.*07/.test(ruta) ? "El Manifiesto de Valtravieso 07 Solera Perpetua" : /^(?:pie|valtravieso-pie)/.test(ruta) ? "Pie Firme" : nombre,
    tipo: /0[67]$|nogara|perillana|muniadona/.test(ruta) ? "blanco" : "tinto",
    formato: PRESENTACION.find(([re]) => re.test(ruta))?.[1],
    denominacion: /cerro-cerezo|muniadona|mamblas/.test(ruta) ? "D.O. Arlanza" : /pie-firme/.test(ruta) ? "D.O. Jumilla" : /mil-cantos/.test(ruta) ? "D.O. Ribera del Júcar"
      : /nogara/.test(ruta) ? "D.O. Rueda" : /07$/.test(ruta) ? "Vino de España" : "D.O. Ribera del Duero",
  };
  if (/manifiesto/.test(ruta)) p.anio = null;
  // El «desde» del crianza es la botella en estuche metálico.
  if (ruta === "crianza") p.sinOferta = true;
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["valtravieso.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Cada vino con la D.O. de su ficha (salían todos como Ribera) y precio por estuche o caja, no por botella; fuera surtidos y clubes.",
  rutas: { patronFicha: /\/es\/tienda\/[a-z0-9-]+\/?$/, excluir: /\/tienda\/(?:seleccion|valtravieso-estuches|coleccion|caja-|estuche|3-valdelobas|1bot)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoValtravieso(p.url, p.vino.nombre),
  minimoVinos: 18,
};

export default adaptador;
