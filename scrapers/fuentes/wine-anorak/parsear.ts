// Wine Anorak (wineanorak.com), el blog de Jamie Goode: artículos de la categoría Spain leídos con la
// API pública de WordPress. Cada vino reseñado es un párrafo con el vino en negrita y la nota detrás,
// terminada en la puntuación:
//   <p><strong>Torres Mas La Plana 2020 Penedès, Spain<br></strong>Supple and grainy … 96/100</p>
// Solo se guardan hechos (vino, añada, puntos, autor, título, fecha y enlace): nunca la nota de cata.
import { decodificarEntidades } from "../webs-bodegas/html.ts";
import { limpiarEspacios, slugify } from "../../lib/texto.ts";

export const BASE = "https://wineanorak.com";
/** Categoría «Spain» del blog. */
export const CATEGORIA_SPAIN = 49;
export const AUTOR = "Jamie Goode";
export const MEDIO = "Wine Anorak";

/** Un artículo tal como lo da /wp-json/wp/v2/posts (solo los campos pedidos). */
export interface ArticuloWp {
  id: number;
  date: string;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
}

/** Un vino reseñado dentro de un artículo. */
export interface ResenaLeida {
  /**
   * Único y estable: id del artículo y cabecera del vino (los artículos se actualizan añadiendo
   * notas nuevas arriba, así que el orden no sirve). Una cabecera repetida lleva «-2», «-3»…
   */
  idExterno: string;
  /** Cabecera tal cual («Torres Mas La Plana 2020 Penedès, Spain»). */
  leido: string;
  /** Productor y vino juntos, sin añada ni región («Torres Mas La Plana»). */
  nombre: string;
  anio: number | null;
  /** Lo que va tras la añada: la D.O. o región («Penedès», «Vino de la Tierra Mallorca»). */
  region: string | null;
  puntos: number;
  url: string;
  titulo: string;
  fecha: string;
}

// Países que no son España al final de la cabecera: el vino no entra.
const OTRO_PAIS = /,\s*(?:Portugal|France|Italy|Greece|Australia|California|USA|Japan|Germany|Austria|Argentina|Chile|South Africa|New Zealand|England|Bordeaux|Burgundy)\s*$/i;
const PUNTOS = /\b(\d{2}(?:\.\d)?)\s*\/\s*100\b/;
const ANIO = /\s((?:19[5-9]|20[0-4])\d|NV)\b/g;

/**
 * Cabecera de la reseña → nombre, añada y región. Null si el vino no es español o no lleva añada
 * (las cabeceras sin añada son apartados del artículo, no vinos).
 */
export function partirCabecera(cabecera: string): { nombre: string; anio: number | null; region: string | null } | null {
  let t = limpiarEspacios(cabecera)
    .replace(/\s*\([^)]*\)\s*$/, "") // «(magnum)», «(2026 release)», «(revisited…)»
    .replace(/\s*\([^)]*\)\s*$/, "");
  if (OTRO_PAIS.test(t)) return null;
  t = t.replace(/,?\s+Spain\s*$/i, "").trim();
  // La última añada de la cabecera: «Torres Varietat Recuperada No 23 Forcada 2022 Penedès».
  let m: RegExpExecArray | null = null;
  for (let x; (x = ANIO.exec(t)); ) m = x;
  ANIO.lastIndex = 0;
  if (!m) return null;
  const nombre = t.slice(0, m.index).replace(/[\s,–-]+$/, "").trim();
  const region = t.slice(m.index + m[0].length).replace(/^[\s,–-]+/, "").trim() || null;
  if (nombre.split(" ").length < 1 || nombre.length < 3) return null;
  return { nombre, anio: m[1] === "NV" ? null : Number(m[1]), region };
}

/** Reseñas de un artículo: párrafos que empiezan por el vino en negrita y llevan puntos sobre 100. */
export function resenasDeArticulo(a: ArticuloWp): ResenaLeida[] {
  const out: ResenaLeida[] = [];
  const titulo = limpiarEspacios(decodificarEntidades(a.title.rendered));
  const vistos = new Map<string, number>();
  for (const [, parrafo] of a.content.rendered.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
    const m = parrafo!.match(/^\s*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/);
    if (!m) continue;
    const cabecera = limpiarEspacios(decodificarEntidades(m[1]!.replace(/<br\s*\/?>/g, " ")));
    const nota = decodificarEntidades(m[2]!);
    const p = nota.match(PUNTOS) ?? cabecera.match(PUNTOS);
    if (!p) continue;
    const base = `${a.id}-${slugify(cabecera.replace(PUNTOS, "")).slice(0, 120)}`;
    const veces = (vistos.get(base) ?? 0) + 1;
    vistos.set(base, veces);
    const partes = partirCabecera(cabecera.replace(PUNTOS, ""));
    const puntos = Number(p[1]);
    if (!partes || !(puntos > 50 && puntos <= 100)) continue;
    out.push({
      idExterno: veces === 1 ? base : `${base}-${veces}`,
      leido: cabecera,
      ...partes,
      puntos,
      url: a.link,
      titulo,
      fecha: a.date.slice(0, 10),
    });
  }
  return out;
}
