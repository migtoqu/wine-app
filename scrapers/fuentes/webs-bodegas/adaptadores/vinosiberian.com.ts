import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const JARO = "Viñas del Jaro";
const CAL_GRAU = "Bodegas y Viñedos de Cal Grau";

/** Vinos Iberian: la ficha dice «Bodega Viñas del Jaro», «Bodega y Viñedos de Cal Grau» (Priorat) o «Viñedos de Yaso» (Toro). */
export function vinoIberian(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const grau = /badaceli|agnes|les-ones|la-ninota/.test(url);
  const p: ParcialProducto = {
    // Dos mágnum llevan título de anuncio («Todo un priorato»).
    nombre: /vino-badaceli/.test(url) ? "Clos Badaceli" : /agnes/.test(url) ? "La Petite Agnès"
      : nombre.replace(/\bmagnum\b|\b150 cl\b|\b20\d\d\b/gi, " ").replace(/\s+/g, " ").trim(),
    bodega: grau ? CAL_GRAU : JARO,
    tipo: /blanca|albillo|valdejaros/.test(url) ? "blanco" : "tinto",
    denominacion: grau ? "D.O.Ca. Priorat" : /yaso/.test(url) ? "D.O. Toro" : /valdejaros/.test(url) ? "D.O. Rueda" : "D.O. Ribera del Duero",
  };
  if (/magnum/.test(url)) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["vinosiberian.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Todo salía como Ribera del Duero; los de Cal Grau van a su bodega. Fuera packs, visitas, vermut y aceite.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:pack-|vermut|aove|visita|vista)/ },
  evidenciasMin: 0,
  bodegaSitio: JARO,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoIberian(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 18,
};

export default adaptador;
