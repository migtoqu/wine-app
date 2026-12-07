// C.R. D.O. Montsant (domontsant.com, WordPress + WPBakery): el directorio /directori-de-cellers/ se pinta
// con un localizador por script, sin datos en el HTML, pero cada celler tiene ficha propia /celler/<slug>/
// y el índice de Yoast publica `celler-sitemap.xml` (en catalán, más las copias /es/ y /en/, que no se
// leen). Cada ficha trae bloques con encabezado h4: «Adreça» («C/Afores s/n, 43736, El Molar»), «Correu»
// (Cloudflare ofusca el texto, pero el `title` del enlace lleva el email en claro), «Telèfon» y «Web».
// La descripción, las imágenes y los artículos relacionados no se leen. Toda la D.O. está en Tarragona.
import * as cheerio from "cheerio";
import type { Contexto } from "../../lib/ejecucion.ts";
import { limpiarEspacios, textoONull } from "../../lib/texto.ts";
import { primerTelefono } from "./costers-segre.ts";
import type { DefinicionConsejo, EntradaListado, FichaConsejo } from "./comun/tipos.ts";

export const SLUG_FUENTE = "cr-montsant";
export const BASE = "https://www.domontsant.com";
export const URL_SITEMAP = `${BASE}/celler-sitemap.xml`;

const t = (s: string | undefined | null) => textoONull(limpiarEspacios(s ?? ""));

/** Slug de una ficha en catalán (/celler/<slug>/); las de /es/ y /en/ son copias y dan null. */
export function slugDe(url: string): string | null {
  const m = /^\/celler\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(new URL(url, BASE).pathname);
  return m ? m[1]! : null;
}

export function fichasDeSitemap(xml: string): EntradaListado[] {
  const out: EntradaListado[] = [];
  const vistos = new Set<string>();
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const slug = slugDe(m[1]!);
    if (!slug || vistos.has(slug)) continue;
    vistos.add(slug);
    out.push({ url: `${BASE}/celler/${slug}/`, datos: { id_externo: `slug:${slug}` } });
  }
  return out;
}

/** «C/Afores s/n, 43736, El Molar» o «Pl. Major 1, 43730 Falset» → calle, CP y municipio. */
export function partirDireccion(texto: string | null): { direccion: string | null; cp: string | null; municipio: string | null } {
  if (!texto) return { direccion: null, cp: null, municipio: null };
  const partes = texto.split(/\s*,\s*/).map(limpiarEspacios).filter(Boolean);
  const i = partes.findIndex((p) => /(^|\s)\d{5}(\s|$)/.test(p));
  if (i < 0) return { direccion: t(texto), cp: null, municipio: null };
  const m = /^(.*?)\s*\b(\d{5})\b\s*(.*)$/.exec(partes[i]!)!;
  const calle = [...partes.slice(0, i), m[1]].filter((p): p is string => !!p && !!t(p));
  // Tras el CP va el municipio (en la misma parte o en la siguiente); «(Tarragona)» sobra.
  const resto = t(m[3]) ?? partes[i + 1] ?? null;
  const municipio = t(resto?.replace(/\(?\s*tarragona\s*\)?\.?$/i, "").replace(/[.\s]+$/, ""));
  return { direccion: t(calle.join(", ")), cp: m[2]!, municipio };
}

export function parsearFicha(html: string, entrada: EntradaListado): FichaConsejo {
  const $ = cheerio.load(html);
  const nombre = t($("h1.page-title").first().text()) ?? t($("h1").first().text()) ?? entrada.datos.nombre;
  if (!nombre) throw new Error(`Ficha sin nombre: ${entrada.url}`);

  // Cada dato es un h4 seguido de su valor dentro del mismo .wpb_wrapper.
  const bloque = (titulo: RegExp) => {
    const h = $("h4").filter((_, el) => titulo.test(limpiarEspacios($(el).text()))).first();
    return h.length ? h.parent() : null;
  };
  const valor = (titulo: RegExp) => {
    const b = bloque(titulo)?.clone();
    if (!b) return null;
    b.find("h4").remove();
    b.find("br").replaceWith(", ");
    return t(b.text());
  };

  const dir = partirDireccion(valor(/^adre[çc]a$/i));
  const correo = bloque(/^correu$/i)?.find("a").first();
  const email = (correo?.attr("title") ?? correo?.attr("href")?.replace(/^mailto:/i, "") ?? "").trim().toLowerCase();
  const hrefWeb = bloque(/^web$/i)?.find("a[href]").first().attr("href")?.trim() ?? valor(/^web$/i);
  const web = hrefWeb && /\./.test(hrefWeb) && !/domontsant\.com/i.test(hrefWeb)
    ? (/^https?:\/\//i.test(hrefWeb) ? hrefWeb : `http://${hrefWeb}`) : null;

  return {
    url: entrada.url,
    id_externo: entrada.datos.id_externo ?? `slug:${slugDe(entrada.url)}`,
    nombre,
    direccion: dir.direccion,
    codigo_postal: dir.cp,
    municipio: dir.municipio,
    provincia_texto: "Tarragona",
    ubicacion: null,
    web,
    telefono: primerTelefono(valor(/^tel[èe]fon$/i)),
    email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? email : null,
    marcas: [],
    enoturismo: null,
    extra: {},
  };
}

export const consejoMontsant: DefinicionConsejo = {
  slug: SLUG_FUENTE,
  denominacion: { slug: "montsant", nombre: "Montsant" },
  urlsRobots: [URL_SITEMAP, `${BASE}/celler/celler-cooperatiu-el-molar/`],
  provinciaUnica: "Tarragona",
  async listar(ctx: Contexto) {
    return fichasDeSitemap((await ctx.http.get(URL_SITEMAP)).texto);
  },
  parsearFicha,
};
