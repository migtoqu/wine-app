// Spanish Wine Lover (spanishwinelover.com): notas de cata de vinos españoles con puntos sobre 100.
// /notas-de-cata es una tabla con todas las catas (puntos, vino, añada, tipo y D.O.) que enlaza a una
// ficha /notas-de-cata/<slug> con la bodega, la fecha de cata y el catador. Solo se guardan hechos
// (vino, bodega, añada, puntos, catador, fecha y enlace): nunca la nota de cata, el precio ni las fotos.
import * as cheerio from "cheerio";
import { limpiarEspacios, textoONull } from "../../lib/texto.ts";

export const BASE = "https://spanishwinelover.com";
export const URL_LISTADO = `${BASE}/notas-de-cata`;
export const MEDIO = "Spanish Wine Lover";

const t = (s: string | undefined | null) => textoONull(limpiarEspacios(s ?? ""));

/** Una fila de la tabla del listado. */
export interface FilaListado {
  slug: string;
  url: string;
  vino: string;
  anio: number | null;
  /** «Tinto», «Espumoso», «Amontillado»…; null si la celda va vacía. */
  tipo: string | null;
  region: string | null;
  puntos: number;
}

export function slugDe(href: string): string | null {
  const m = /^\/notas-de-cata\/([a-z0-9]+(?:-[a-z0-9]*)*)$/.exec(new URL(href, `${BASE}/`).pathname);
  return m ? m[1]! : null;
}

export function parsearListado(html: string): FilaListado[] {
  const $ = cheerio.load(html);
  const out: FilaListado[] = [];
  const vistos = new Set<string>();
  $("tr").each((_, tr) => {
    const celdas = $(tr).children("td");
    if (celdas.length < 5) return;
    const a = celdas.eq(1).find("a[href]").first();
    const slug = slugDe(a.attr("href") ?? "");
    const puntos = Number(t(celdas.eq(0).text()));
    const vino = t(a.text());
    if (!slug || !vino || vistos.has(slug) || !Number.isFinite(puntos) || puntos <= 0 || puntos > 100) return;
    vistos.add(slug);
    const anio = Number(t(celdas.eq(2).text()));
    out.push({
      slug,
      url: `${URL_LISTADO}/${slug}`,
      vino,
      anio: Number.isInteger(anio) && anio >= 1800 && anio <= 2100 ? anio : null,
      tipo: t(celdas.eq(3).text()),
      region: t(celdas.eq(4).text()),
      puntos,
    });
  });
  return out;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «28 de noviembre de 2015» → «2015-11-28». */
export function fechaDeTexto(s: string | null): string | null {
  const m = /^(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(\d{4})$/i.exec(limpiarEspacios(s ?? ""));
  const mes = m ? MESES.indexOf(m[2]!.toLowerCase()) : -1;
  if (!m || mes < 0) return null;
  return `${m[3]}-${String(mes + 1).padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
}

/** Lo que aporta la ficha sobre el listado. */
export interface DatosFicha {
  bodega: string | null;
  fecha: string | null;
  catador: string | null;
}

export function parsearFicha(html: string): DatosFicha {
  const $ = cheerio.load(html);
  const bodega = t($(".blog-post-meta a[href^='bodega/'], .blog-post-meta a[href*='/bodega/']").first().text());
  const dato = (etiqueta: RegExp) => {
    const p = $("p").filter((_, el) => etiqueta.test(limpiarEspacios($(el).children("strong").first().text()))).first();
    if (!p.length) return null;
    const c = p.clone();
    c.children("strong").remove();
    return t(c.text());
  };
  return { bodega, fecha: fechaDeTexto(dato(/^fecha de cata:?$/i)), catador: dato(/^catador(a)?:?$/i) };
}
