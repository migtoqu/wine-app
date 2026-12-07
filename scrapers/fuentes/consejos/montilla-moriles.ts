// C.R. D.O.P. Montilla-Moriles (montillamoriles.es, WordPress + Web 2.0 Directory): el listado se pinta
// por script, pero cada bodega tiene ficha /bodegas/listado/bodegas-listado/<slug>/ y Yoast publica
// `w2dc_listing-sitemap.xml` (con las copias /en/, que no se leen). La ficha trae campos
// `w2dc-listing-field--<campo>`: dirección en una línea («Avda. Europa, 20 Montilla 14550 Córdoba»),
// teléfono, email y la marca «Visits» si es visitable; el mapa lleva las coordenadas de la bodega.
// El directorio incluye productores de vinagre (D.O.P. Vinagre de Montilla-Moriles): se descartan.
// La zona es del sur de Córdoba, pero hay inscritas bodegas de fuera (Fuente Piedra, Málaga).
import * as cheerio from "cheerio";
import type { Contexto } from "../../lib/ejecucion.ts";
import type { Punto } from "../../lib/geo.ts";
import { claveTexto, limpiarEspacios, textoONull } from "../../lib/texto.ts";
import { primerTelefono } from "./costers-segre.ts";
import type { DefinicionConsejo, EntradaListado, FichaConsejo } from "./comun/tipos.ts";

export const SLUG_FUENTE = "cr-montilla-moriles";
export const BASE = "https://www.montillamoriles.es";
export const URL_SITEMAP = `${BASE}/w2dc_listing-sitemap.xml`;
const RUTA = "/bodegas/listado/bodegas-listado/";

const t = (s: string | undefined | null) => textoONull(limpiarEspacios(s ?? ""));

export function slugDe(url: string): string | null {
  const m = /^\/bodegas\/listado\/bodegas-listado\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(new URL(url, BASE).pathname);
  return m ? m[1]! : null;
}

export function fichasDeSitemap(xml: string): EntradaListado[] {
  const out: EntradaListado[] = [];
  const vistos = new Set<string>();
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const slug = slugDe(m[1]!);
    if (!slug || vistos.has(slug)) continue;
    vistos.add(slug);
    out.push({ url: `${BASE}${RUTA}${slug}/`, datos: { id_externo: `slug:${slug}` } });
  }
  return out;
}

/** Municipios de la zona (y Córdoba capital), del más largo al más corto para que gane el completo. */
export const MUNICIPIOS = [
  "Aguilar de la Frontera", "Montemayor", "Montilla", "Moriles", "Puente Genil", "Lucena", "Doña Mencía",
  "Cabra", "Baena", "Castro del Río", "Espejo", "Fernán-Núñez", "La Rambla", "Montalbán de Córdoba",
  "Monturque", "Nueva Carteya", "Santaella", "La Carlota", "Rute", "Córdoba", "Montalbán",
].sort((a, b) => b.length - a.length);

/** Formas cortas con que la fuente escribe algunos municipios. */
const ALIAS: Record<string, string> = { "Montalbán": "Montalbán de Córdoba" };

/**
 * «Ctra. Córdoba-Málaga, N-331 km 47'5 Montilla 14550 Córdoba» → calle, municipio y CP. El municipio
 * va pegado a la calle, sin coma: se reconoce por la lista de la zona. Un CP de fuera de Córdoba es una
 * errata («Moriles 15510») y no se usa. Un apartado de correos no es una calle.
 */
export function partirDireccion(texto: string | null): {
  direccion: string | null; cp: string | null; municipio: string | null; provincia: string | null;
} {
  if (!texto) return { direccion: null, cp: null, municipio: null, provincia: null };
  const m = /^(.*?)\s*\b(\d{5})\b\s*([^\d,]*)$/.exec(texto);
  const antes = m ? m[1]! : texto;
  const provincia = t(m?.[3]?.replace(/[()]/g, "")) ?? "Córdoba";
  const deCordoba = claveTexto(provincia) === "cordoba";
  // Un CP de fuera con «Córdoba» detrás es una errata; si la dirección dice otra provincia, vale.
  const cp = m && (!deCordoba || m[2]!.startsWith("14")) ? m[2]! : null;
  let calle = antes;
  let municipio: string | null = null;
  const clave = claveTexto(antes);
  for (const mun of MUNICIPIOS) {
    const c = claveTexto(mun);
    if (clave === c || clave.endsWith(` ${c}`)) {
      municipio = ALIAS[mun] ?? mun;
      // Se corta por palabras del final hasta que lo cortado sea el municipio («Fernán-Núñez» o «Fernan Nuñez»).
      const palabras = antes.split(/\s+/);
      let n = 1;
      while (n < palabras.length && claveTexto(palabras.slice(-n).join(" ")) !== c) n++;
      calle = palabras.slice(0, palabras.length - n).join(" ");
      break;
    }
  }
  calle = calle.replace(/[,\s]+$/, "");
  const direccion = /^apartado\b|^apdo\b/i.test(calle) ? null : t(calle);
  return { direccion, cp, municipio, provincia };
}

export function parsearFicha(html: string, entrada: EntradaListado): FichaConsejo | null {
  const $ = cheerio.load(html);
  const nombre = t($("h1.w2dc-dir-el--page-title").first().text()) ?? t($("h1").first().text()) ?? entrada.datos.nombre;
  if (!nombre) throw new Error(`Ficha sin nombre: ${entrada.url}`);
  if (/vinagre|vinegar/i.test(nombre)) return null;

  const campo = (c: string) => $(`.w2dc-listing-field--${c} .w2dc-listing-field__value`).first();
  const dir = partirDireccion(t(campo("address").text()));
  const email = (campo("email").find("a[href^='mailto:']").attr("href")?.slice(7) ?? campo("email").text()).trim().toLowerCase();
  const hrefWeb = campo("website").find("a[href]").attr("href") ?? campo("web").find("a[href]").attr("href") ?? null;
  const visitas = $(".w2dc-listing-field--list .w2dc-listing-content__chip")
    .filter((_, el) => /visit/i.test($(el).text())).length > 0;

  const mapa = $("[data-listing-map] [data-start-lat]").first();
  const lat = Number(mapa.attr("data-start-lat"));
  const lng = Number(mapa.attr("data-start-lng"));
  // Solo coordenadas de Andalucía (un mapa sin bodega centra en otro sitio).
  const ubicacion: Punto | null = lat > 36 && lat < 38.8 && lng > -7.6 && lng < -1.6 ? { lat, lng } : null;

  return {
    url: entrada.url,
    id_externo: entrada.datos.id_externo ?? `slug:${slugDe(entrada.url)}`,
    nombre,
    direccion: dir.direccion,
    codigo_postal: dir.cp,
    municipio: dir.municipio,
    provincia_texto: dir.provincia,
    ubicacion,
    web: hrefWeb && /^https?:\/\//i.test(hrefWeb) && !/montillamoriles\.es/i.test(hrefWeb) ? hrefWeb : null,
    telefono: primerTelefono(t(campo("phone").text())),
    email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? email : null,
    marcas: [],
    enoturismo: visitas ? true : null,
    extra: {},
  };
}

export const consejoMontillaMoriles: DefinicionConsejo = {
  slug: SLUG_FUENTE,
  denominacion: { slug: "montilla-moriles", nombre: "Montilla-Moriles" },
  urlsRobots: [URL_SITEMAP, `${BASE}${RUTA}bodegas-robles/`],
  async listar(ctx: Contexto) {
    return fichasDeSitemap((await ctx.http.get(URL_SITEMAP)).texto);
  },
  parsearFicha,
};
