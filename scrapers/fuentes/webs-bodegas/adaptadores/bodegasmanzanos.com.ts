import { limpiarEspacios } from "../../../lib/texto.ts";
import { extraerVariedades, tipoDe } from "../extraer.ts";
import { grado, texto } from "./comun.ts";
import type { AdaptadorSitio, FichaAdaptador, ParcialVino } from "./tipos.ts";

/**
 * Bodegas Manzanos (Haro, Azagra y Campanas): Rioja, Navarra y algunas marcas en Ribera y Cava.
 * Fichas `/project/<vino>/`: h1 = marca, subtítulo = vino, primer párrafo = D.O. (los premios van
 * detrás en el mismo bloque y el genérico los pegaba: «D.O.Ca. RiojaBerliner Wein Trophy»).
 * La tienda (tienda.bodegasmanzanos.com) repite los vinos con otros nombres y vende sangría: fuera.
 */
function dato(f: FichaAdaptador, titulo: RegExp): string | null {
  const h3 = f.$(".et_pb_text_inner h3").filter((_, x) => titulo.test(limpiarEspacios(f.$(x).text()))).first();
  return h3.length ? limpiarEspacios(h3.next("p").text()) || null : null;
}

/** «Finca Manzanos» + «Blanco» → «Finca Manzanos Blanco» (sin repetir si el h1 ya lo lleva). */
export function nombreManzanos(marca: string, sub: string): string {
  const m = limpiarEspacios(marca);
  const s = limpiarEspacios(sub);
  if (!s || m.toLowerCase().includes(s.toLowerCase())) return m;
  if (!m || s.toLowerCase().startsWith(m.toLowerCase())) return s;
  return `${m} ${s}`;
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasmanzanos.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-09. El genérico leía /vinos/ (rejilla) como fichas, pegaba la D.O. a los premios y metía la tienda (duplicados, sangría).",
  rutas: {
    sitemaps: ["/project-sitemap.xml"],
    patronFicha: /^https:\/\/bodegasmanzanos\.com\/project\/[a-z0-9-]+\/?$/,
    excluir: /tienda\.bodegasmanzanos\.com|\/project\/[a-z0-9-]*sangria[a-z0-9-]*\/?$/,
  },
  selectores: { nombre: "h1.et_pb_module_header" },
  evidenciasMin: 0,
  extraerVino: (f) => {
    const marca = texto(f, "h1.et_pb_module_header");
    if (!marca) return { nombre: "" };
    const p: ParcialVino = { nombre: nombreManzanos(marca, texto(f, ".et_pb_fullwidth_header_subhead")) };
    const den = limpiarEspacios(f.$(".et_pb_header_content_wrapper p").first().text());
    if (/^(?:d\.?\s?o|vino de)/i.test(den)) p.denominacion = den;
    // El dato ya es el grado: «13%» (sin «vol», que `grado` pide a un «%» suelto).
    const g = grado(`${dato(f, /^alcohol$/i) ?? ""} vol`);
    if (g) p.grado = g;
    const uvas = dato(f, /^variedad/i);
    const variedades = uvas ? extraerVariedades(uvas) : [];
    if (variedades.length) p.variedades = variedades;
    const tipo = dato(f, /^tipo de vino$/i);
    const t = /cava|espumoso|brut/i.test(`${tipo ?? ""} ${den}`) ? "espumoso" : tipo ? tipoDe(tipo, "", []) : null;
    if (t) p.tipo = t;
    else if (f.vino.tipo == null) {
      const n = tipoDe(p.nombre!, "", []);
      if (n) p.tipo = n;
    }
    return p;
  },
  minimoVinos: 60,
};
export default adaptador;
