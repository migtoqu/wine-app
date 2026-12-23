import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

const BLANCOS = /polvorete|zarzal|revelia/;
const BIERZO = /polvorete|zarzal|revelia|bestizo/;

/** La tienda no da color ni D.O. en la ficha: la D.O. es la categoría y el color, el de cada vino. */
export function vinoEmilioMoro(url: string, nombre: string, categorias: string[]): ParcialVino {
  // Sin «Nuestros Vinos» son vinos importados (Borgogno, Carranco, Perrier…), estuches o accesorios.
  if (!categorias.includes("Nuestros Vinos")) return { nombre: "" };
  return {
    nombre: /^vendimia seleccionada$/i.test(nombre) ? "Emilio Moro Vendimia Seleccionada" : nombre,
    tipo: BLANCOS.test(url) ? "blanco" : /elalba/.test(url) ? "rosado" : "tinto",
    denominacion: categorias.includes("El Bierzo") || BIERZO.test(url) ? "D.O. Bierzo" : "D.O. Ribera del Duero",
  };
}

/**
 * Emilio Moro (Ribera del Duero y Bierzo). WooCommerce con el catálogo propio en la categoría
 * «Nuestros Vinos», mezclado con vinos importados. Las páginas `/nuestros-vinos/` repiten los mismos
 * vinos con «Emilio Moro» por título: solo cuentan las fichas de la tienda.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["emiliomoro.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. 46 vinos a revisión por falta de tipo o D.O. (la mitad, importados).",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  // Todo el catálogo viene por la tienda, con su categoría; el HTML suelto lo repetiría sin ella.
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoEmilioMoro(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 14,
};
export default adaptador;
