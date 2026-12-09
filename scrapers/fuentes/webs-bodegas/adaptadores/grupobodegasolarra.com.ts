import { limpiarEspacios } from "../../../lib/texto.ts";
import { extraerVariedades } from "../extraer.ts";
import { grado, tipoPorUvaPrincipal } from "./comun.ts";
import type { AdaptadorSitio, FichaAdaptador, ParcialVino } from "./tipos.ts";

/**
 * Grupo Bodegas Olarra: una web (y una tienda Woo) para Olarra (Logroño), Ondarre (Viana),
 * Casa del Valle (Yepes) y Altos de Valdoso (Ribera). La bodega va en la URL de cada vino:
 * `/tienda/<bodega>/<vino>/`. El sitemap está anticuado (fichas de 2017 que dan 404): se lee la tienda.
 */
const BODEGA_URL: Record<string, string> = {
  "b-olarra": "Bodegas Olarra",
  olarra: "Bodegas Olarra",
  ondarre: "Bodegas Ondarre",
  "casa-del-valle": "Bodegas y viñedos Casa del Valle",
  "altos-valdoso": "Altos de Valdoso",
};

export function bodegaOlarra(url: string): string | null {
  const m = url.match(/\/tienda\/([a-z0-9-]+)\//);
  return m ? BODEGA_URL[m[1]!] ?? null : null;
}

/** Sección de la ficha: `h3` («COMPOSICIÓN VARIETAL», «GRADO») y el párrafo que la sigue. */
function seccion(f: FichaAdaptador, titulo: RegExp): string | null {
  const h3 = f.$("h3").filter((_, x) => titulo.test(limpiarEspacios(f.$(x).text()))).first();
  return h3.length ? limpiarEspacios(h3.nextAll("p").first().text()) || null : null;
}

/** El `<title>` dice tipo y D.O.: «Vino Tinto Añares Crianza DOCa Rioja de Bodegas Olarra». */
export function deTituloOlarra(titulo: string): { tipo?: ParcialVino["tipo"]; denominacion?: string } {
  // «… de Bodegas Olarra», «… de Hacienda Casa del Valle»: la bodega no es parte de la D.O.
  const t = limpiarEspacios(titulo).replace(/\s+de\s+(?:bodegas?|hacienda|los otros)\b.*$/i, "");
  const out: { tipo?: ParcialVino["tipo"]; denominacion?: string } = {};
  if (/^cava\b|\bespumoso\b|\bbrut\b/i.test(t)) out.tipo = "espumoso";
  else {
    const m = t.match(/^vino\s+(tinto|blanco|rosado)\b/i);
    if (m) out.tipo = m[1]!.toLowerCase() as ParcialVino["tipo"];
  }
  const d = t.match(/\b(DOCa|D\.?O\.?Ca\.?|DO|D\.O\.|Vino de la Tierra(?: de)?)\s+([A-ZÁÉÍÓÚ][\wáéíóúñ]+(?: (?:del |de )?[A-ZÁÉÍÓÚ][\wáéíóúñ]+)*)/);
  if (d) out.denominacion = /tierra/i.test(d[1]!) ? `Vino de la Tierra de ${d[2]}` : `D.O. ${d[2]}`;
  return out;
}

const adaptador: AdaptadorSitio = {
  dominios: ["grupobodegasolarra.com"],
  version: 2,
  modo: "completa",
  notas: "Cobertura 2026-12-09. Dominio compartido por Olarra y Ondarre: todo el sitio quedaba en revisión. Packs, clubes y ediciones con etiqueta de patrocinio, fuera.",
  rutas: {
    listados: ["/comprar-vino/", "/comprar-vino/page/2/", "/comprar-vino/page/3/", "/comprar-vino/page/4/"],
    maxFichas: 100,
    patronFicha: /^https:\/\/www\.grupobodegasolarra\.com\/tienda\/[a-z0-9-]+\/[a-z0-9-]+\/?$/,
    excluir: /\/(?:en|fr|de)\/|\/tienda\/[a-z0-9-]+\/[a-z0-9-]*(?:pack|club|real-sociedad|frizzante|estuche)[a-z0-9-]*\/?$/,
  },
  fichaHtmlWoo: true,
  evidenciasMin: 0,
  bodegaSitio: "Bodegas Olarra",
  marcas: [],
  extraerVino: (f) => {
    const p: ParcialVino = { bodega: bodegaOlarra(f.url), ...deTituloOlarra(f.$("title").first().text()) };
    // Casa del Valle no lo dice en el título sino bajo el nombre: «Vinos de la Tierra de Castilla».
    const texto = limpiarEspacios(f.$("body").text());
    if (!p.denominacion && /vinos? de la tierra de castilla\b/i.test(texto)) p.denominacion = "Vino de la Tierra de Castilla";
    // «Denominación de Origen: Vino Varietal» (Acantus): sin D.O.
    if (!p.denominacion && /denominaci[oó]n de origen:\s*vino varietal/i.test(texto)) p.denominacion = "Vino de España";
    // Uvas y grado de sus secciones: el texto de la ficha lleva los premios y otros vinos de la marca.
    const uvas = seccion(f, /composici[oó]n varietal|variedad/i);
    // «Selección de Tempranillos y otras variedades (Garnacha, …)»: el plural no casa con el diccionario.
    const variedades = uvas ? extraerVariedades(uvas.replace(/\b(tempranillo|garnacha|viura|graciano|mazuelo)s\b/gi, "$1")) : f.vino.variedades;
    p.variedades = variedades;
    const g = grado(`${(seccion(f, /^grado$/i) ?? "").replace(/\s*%.*$/, "")}% vol`);
    if (g) p.grado = g;
    if (!p.tipo) {
      const t = tipoPorUvaPrincipal(variedades);
      if (t) p.tipo = t;
    }
    // «El Rayo 2021» / «El Rayo 22»: la añada no es parte del nombre.
    const n = f.vino.nombre.replace(/\s+(?:20)?\d{2}$/, "");
    if (n !== f.vino.nombre) p.nombre = n;
    return p;
  },
  minimoVinos: 35,
};
export default adaptador;
