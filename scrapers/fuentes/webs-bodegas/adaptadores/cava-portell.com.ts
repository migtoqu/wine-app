import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Categorías de la tienda: «Caves Guarda», «Vins blancs», «Vins Rosats», «Vins negres». */
export function vinoPortell(nombre: string, categorias: string[]): ParcialProducto {
  const c = categorias.join(" | ");
  const cava = /caves guarda/i.test(c);
  const n = nombre.replace(/^Cava Petrignano$/, "Portell Cava Petrignano").replace(/\bMacabeo Fermentado en Barrica$/, "Macabeu Fermentat en Bota");
  const p: ParcialProducto = { nombre: n, sinOferta: true };
  // Los vinos tranquilos no dicen D.O. en la web.
  if (cava) p.denominacion = "D.O. Cava";
  const tipo = cava ? "espumoso" : /rosats/i.test(c) ? "rosado" : /blancs/i.test(c) ? "blanco" : /negres/i.test(c) ? "tinto" : undefined;
  if (tipo) p.tipo = tipo;
  return p;
}

/** Portell (Sarral). Woo sin venta: los 24 vinos llevan un precio de relleno de 20 € que la ficha no enseña. */
const adaptador: AdaptadorSitio = {
  dominios: ["cava-portell.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Tipo por la categoría (los rosados salían tintos); sin ofertas: 20 € en todos es un relleno.",
  rutas: { patronFicha: /\/producte\/[a-z0-9-]+-esp\/?$/ },
  evidenciasMin: 0,
  // Todo el catálogo viene por la tienda, con su categoría; el HTML suelto lo repetiría sin ella.
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoPortell(p.vino.nombre, p.categorias),
  minimoVinos: 23,
};
export default adaptador;
