import { limpiarEspacios } from "../../../lib/texto.ts";
import { extraerVariedades } from "../extraer.ts";
import { texto, tipoPorUvaPrincipal } from "./comun.ts";
import type { AdaptadorSitio, FichaAdaptador, ParcialVino } from "./tipos.ts";

/**
 * Web común del grupo CVNE (cvne.com). Cada ficha `/vinos/<vino>/` trae una ficha técnica con
 * «Nombre del Vino», «Bodega», «Zona de Producción» y «Cosecha»: la bodega de la ficha decide a quién
 * va el vino. Cune, Imperial, Monopole y Asúa son marcas de CVNE (Haro); Viña Real, Contino,
 * Virgen del Galir (Valdeorras), La Val (Rías Baixas), Bela (Rueda y Ribera) y Roger Goulart (Cava)
 * son bodegas propias del grupo: las de otra bodega van a revisión, nunca a CVNE.
 * Solo las fichas del sitio principal: la tienda (tienda.cvne.com) repite los vinos con otros nombres.
 */
const BODEGA_APP: Record<string, string> = {
  cune: "Cvne",
  imperial: "Cvne",
  monopole: "Cvne",
  asua: "Cvne",
  "vina real": "Viña Real",
  "vinedos del contino": "Viñedos del Contino",
  "virgen del galir": "Virgen del Galir",
  "la val": "Bodegas La Val",
  bela: "Bela",
  "roger goulart": "Roger Goulart",
};

const clave = (s: string) => limpiarEspacios(s).normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();

/** «Rioja», «Rioja Alavesa», «D.O. Rueda», «Cava» → texto que entiende el detector de D.O. */
export function denominacionCvne(zona: string | null): string | undefined {
  const z = limpiarEspacios(zona ?? "").replace(/^d\.?\s?o\.?\s*(?:ca\.?\s*)?/i, "");
  if (!z) return undefined;
  return `D.O. ${/^rioja\b/i.test(z) ? "Rioja" : z}`;
}

export function bodegaCvne(bodegaFicha: string | null, zona: string | null): string | null {
  const b = BODEGA_APP[clave(bodegaFicha ?? "")];
  if (b) return b;
  // «Sede e Fame» no rellena la bodega: en Valdeorras el grupo solo tiene Virgen del Galir.
  return /valdeorras/i.test(zona ?? "") ? "Virgen del Galir" : null;
}

/** Valor de un dato de la ficha técnica (`.vft`: título en `.vft__titulo` y el valor detrás). */
function dato(f: FichaAdaptador, titulo: RegExp): string | null {
  const el = f.$(".ficha__vino_ft .vft").filter((_, x) => titulo.test(limpiarEspacios(f.$(x).find(".vft__titulo").text()))).first();
  if (!el.length) return null;
  const c = el.clone();
  c.find(".vft__titulo").remove();
  c.find("br").replaceWith(", ");
  return limpiarEspacios(c.text()) || null;
}

const adaptador: AdaptadorSitio = {
  dominios: ["cvne.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-09. Dominio compartido por Cvne y Viña Real (y el resto del grupo): sin adaptador todo el sitio quedaba en revisión. Con `bodegaSitio`, cada vino va a la bodega del grupo que dice su ficha.",
  rutas: {
    sitemaps: ["/vinos-sitemap.xml"],
    patronFicha: /^https:\/\/cvne\.com\/vinos\/[a-z0-9-]+\/?$/,
  },
  selectores: { nombre: "h1" },
  evidenciasMin: 0,
  bodegaSitio: "Cvne",
  // Sin bodega en la ficha (ni Valdeorras): «dudosa», a revisión.
  marcas: [],
  extraerVino: (f) => {
    // Sin ficha técnica no es la ficha de un vino («Joven», «Crianza», «Orgánicos» cuelgan de /vinos/).
    const n = dato(f, /^nombre del vino$/i);
    if (!n) return { nombre: "" };
    const zona = dato(f, /^zona de producci[oó]n$/i);
    // El h1 es el nombre completo («Corona Gran Reserva» frente a «Corona» en la ficha técnica).
    const h1 = texto(f, "h1");
    const p: ParcialVino = { nombre: limpiarEspacios((h1 || n).replace(/\s+[–-]\s+organic$/i, "")), bodega: bodegaCvne(dato(f, /^bodega$/i), zona) };
    const den = denominacionCvne(zona);
    if (den) p.denominacion = den;
    const cosecha = dato(f, /^cosecha$/i)?.match(/^(?:19|20)\d\d$/);
    if (cosecha) p.anio = Number(cosecha[0]);
    const uvas = dato(f, /^variedad/i);
    const variedades = uvas ? extraerVariedades(uvas) : [];
    if (variedades.length) p.variedades = variedades;
    if (/cava/i.test(zona ?? "")) p.tipo = "espumoso";
    else if (f.vino.tipo == null) {
      const t = tipoPorUvaPrincipal(variedades.length ? variedades : f.vino.variedades);
      if (t) p.tipo = t;
    }
    return p;
  },
  minimoVinos: 50,
};
export default adaptador;
