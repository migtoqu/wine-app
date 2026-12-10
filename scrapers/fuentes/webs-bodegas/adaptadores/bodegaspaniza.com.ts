import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas Paniza (Paniza, D.O.P. Cariñena). Tienda WooCommerce con fichas en `/vino/<color>/<vino>/`;
 * `/vino/<marca>/` («Crianza», «Joven», «Jabalí») son categorías, no vinos. Los tres Íbero de Paniza
 * se llaman igual en la tienda: el grado de crianza va en la URL.
 */
const CRIANZAS: [RegExp, string][] = [
  [/gran-reserva/, "Gran Reserva"],
  [/reserva/, "Reserva"],
  [/crianza/, "Crianza"],
];

const adaptador: AdaptadorSitio = {
  dominios: ["bodegaspaniza.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Fuera las categorías /vino/<marca>/; Íbero con su crianza; erratas del nombre.",
  fichaHtmlWoo: true,
  rutas: { patronFicha: /^https:\/\/bodegaspaniza\.com\/vino\/[a-z-]+\/[a-z0-9-]+\/?$/ },
  extraerVino: (f) => {
    let nombre = f.vino.nombre.replace(/\bTrempranillo\b/g, "Tempranillo");
    if (/^[ÍI]bero de Paniza$/i.test(nombre)) {
      const c = CRIANZAS.find(([re]) => re.test(f.url));
      if (c) nombre = `${nombre} ${c[1]}`;
    }
    return nombre === f.vino.nombre ? null : { nombre };
  },
  minimoVinos: 18,
};
export default adaptador;
