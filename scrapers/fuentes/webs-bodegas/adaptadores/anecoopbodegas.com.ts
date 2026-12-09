import { limpiarEspacios } from "../../../lib/texto.ts";
import type { AdaptadorSitio, FichaAdaptador, ParcialVino } from "./tipos.ts";

/** Categorías de la ficha (en castellano) → tipo de vino. «medalla-de-oro» no dice nada. */
const TIPO_CATEGORIA: Record<string, ParcialVino["tipo"]> = {
  espumosos: "espumoso",
  "vinos-de-licor": "dulce",
  blancos: "blanco",
  tintos: "tinto",
  rosados: "rosado",
};
const CATEGORIAS_ES = /\/portfolio_category\/(espumosos|vinos-de-licor|blancos|tintos|rosados|vinos-de-baja-graduacion|medalla-de-oro|la-vida-en-colores)\//;

/** Valor de una caja de «Detalles»: `h4` («Denominación:», «Bodega:») y lo que la sigue. */
function caja(f: FichaAdaptador, titulo: RegExp) {
  return f.$(".project-info-box").filter((_, x) => titulo.test(limpiarEspacios(f.$(x).find("h4").first().text()))).first();
}

/**
 * Anecoop (Valencia): sus bodegas La Viña (La Font de la Figuera) y Reymos (Cheste), todas D.O.
 * Valencia y sin ficha propia en la app. Fichas `/portfolio-items/<vino>/`; cada vino sale cuatro
 * veces (castellano, inglés, francés y alemán, sin prefijo de idioma): vale la que enlaza a una
 * categoría en castellano. La caja «Tipo» da el tipo; «Denominación», la D.O.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["anecoopbodegas.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-09. El genérico descartaba la mitad por idioma y no leía la D.O. ni el tipo.",
  rutas: {
    sitemaps: ["/wp-sitemap-posts-avada_portfolio-1.xml"],
    patronFicha: /^https:\/\/anecoopbodegas\.com\/portfolio-items\/[a-z0-9-]+\/?$/,
    maxFichas: 100,
  },
  evidenciasMin: 0,
  extraerVino: (f) => {
    const enlaces = caja(f, /^tipo/i).find("a").map((_, a) => f.$(a).attr("href") ?? "").get();
    const es = enlaces.map((h) => h.match(CATEGORIAS_ES)?.[1]).filter((x): x is string => !!x);
    if (es.length === 0) return { nombre: "" };
    // Nombre del <title> («Reymos V.O. – Vinos Anecoop»): el genérico corta las siglas «V.O.».
    const nombre = limpiarEspacios(f.$("title").first().text()).replace(/\s+[–-]\s+Vinos Anecoop$/i, "").replace(/\s+[–-]\s+/g, " ");
    const p: ParcialVino = nombre ? { nombre } : {};
    const tipo = es.map((c) => TIPO_CATEGORIA[c]).find(Boolean);
    if (tipo) p.tipo = tipo;
    const d = limpiarEspacios(caja(f, /^denominaci/i).find(".project-terms").text());
    if (d) p.denominacion = d;
    return p;
  },
  minimoVinos: 15,
};
export default adaptador;
