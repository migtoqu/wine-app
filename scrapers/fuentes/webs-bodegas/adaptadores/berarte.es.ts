import type { AdaptadorSitio } from "./tipos.ts";

/** Producto de la tienda o ficha del catálogo (por la ruta) → nombre del vino en el catálogo. */
const NOMBRES: [RegExp, string][] = [
  [/vendimia-seleccionada/, "Berarte Vendimia Seleccionada"],
  [/crianza/, "Crianza"],
  [/reserva/, "Reserva"],
  [/semidulce/, "Blanco Semidulce"],
  // «Vino Tinto Ecológico Rioja» de la tienda es su «Vino Joven Ecológico».
  [/\/tinto-rioja-caja|\/vino-joven\//, "Joven"],
  [/blanco-fermentado-en-barrica/, "Berarte Ecológico Blanco con Barrica"],
  [/rosado-fermentado-en-barrica/, "Berarte Rosado Fermentado en Barrica"],
  [/blanco-ecologico-rioja/, "Berarte Blanco Ecológico"],
];

/** Nombre del vino según la URL; null si no es una ficha conocida. */
export function nombreBerarte(url: string): string | null {
  return NOMBRES.find(([re]) => re.test(url))?.[1] ?? null;
}

/**
 * Berarte (Elvillar, Rioja Alavesa). Catálogo en `/vino-<estilo>/` y tienda que solo vende cajas
 * (`/comprar/cajas/…`: «Crianza (Caja 6 bots.)», cajas de madera de 2 y 3): cada producto es una
 * oferta por caja del vino del catálogo. Las etiquetas de producto gastaban el presupuesto.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["berarte.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Tienda solo por cajas; los nombres de la tienda no casaban con los del catálogo.",
  rutas: {
    sitemaps: ["/product-sitemap.xml", "/page-sitemap.xml"],
    patronFicha: /^https:\/\/berarte\.es\/(?:comprar\/cajas\/[a-z0-9_-]+\/[a-z0-9-]+|vino-[a-z-]+)\/?$/,
    excluir: /\/(?:etiqueta-producto|vino\/tipo_vino)\//,
  },
  extraerVino: (f) => {
    const nombre = nombreBerarte(f.url);
    return nombre ? { nombre, denominacion: "D.O.Ca. Rioja" } : { nombre: "" };
  },
  minimoVinos: 5,
};
export default adaptador;
