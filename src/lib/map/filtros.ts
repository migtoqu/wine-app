// Filtros del mapa de bodegas (idea de mapa.wine): D.O., provincia, tipo de vino, precio
// máximo por botella y enoturismo. Se aplican en el navegador sobre los puntos ya cargados y
// viajan en la URL (/mapa?do=rioja&tipo=tinto) para poder compartirlos.
import type { BodegaMapa, TipoVino } from "@/lib/catalog/types";

export const TIPOS_MAPA: TipoVino[] = ["tinto", "blanco", "rosado", "espumoso", "generoso", "dulce", "naranja"];
export const PRECIOS_MAPA = [10, 20, 50] as const;

export type FiltrosMapa = {
  do: string | null;
  provincia: string | null;
  tipo: TipoVino | null;
  /** Precio máximo de la botella más barata de la bodega (€). */
  precio: number | null;
  enoturismo: boolean;
};

export const SIN_FILTROS: FiltrosMapa = { do: null, provincia: null, tipo: null, precio: null, enoturismo: false };

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Lee los filtros de la URL; lo que no es válido se ignora. */
export function leerFiltros(params: Record<string, string | string[] | undefined>): FiltrosMapa {
  const d = uno(params.do);
  const p = uno(params.provincia);
  const t = uno(params.tipo);
  const precio = Number(uno(params.precio));
  return {
    do: d && SLUG.test(d) ? d : null,
    provincia: p && SLUG.test(p) ? p : null,
    tipo: t && (TIPOS_MAPA as string[]).includes(t) ? (t as TipoVino) : null,
    precio: (PRECIOS_MAPA as readonly number[]).includes(precio) ? precio : null,
    enoturismo: uno(params.enoturismo) === "1",
  };
}

/** Parámetros de búsqueda de unos filtros (solo los activos). */
export function filtrosAParams(f: FiltrosMapa): URLSearchParams {
  const p = new URLSearchParams();
  if (f.do) p.set("do", f.do);
  if (f.provincia) p.set("provincia", f.provincia);
  if (f.tipo) p.set("tipo", f.tipo);
  if (f.precio) p.set("precio", String(f.precio));
  if (f.enoturismo) p.set("enoturismo", "1");
  return p;
}

export function hayFiltros(f: FiltrosMapa): boolean {
  return Boolean(f.do || f.provincia || f.tipo || f.precio || f.enoturismo);
}

export function cumple(b: BodegaMapa, f: FiltrosMapa): boolean {
  if (f.do && !b.denominaciones.includes(f.do)) return false;
  if (f.provincia && b.provincia_slug !== f.provincia) return false;
  if (f.tipo && !b.tipos.includes(f.tipo)) return false;
  if (f.precio && (b.precio_min == null || Number(b.precio_min) > f.precio)) return false;
  if (f.enoturismo && !b.enoturismo) return false;
  return true;
}

export function filtrar(bodegas: BodegaMapa[], f: FiltrosMapa): BodegaMapa[] {
  return hayFiltros(f) ? bodegas.filter((b) => cumple(b, f)) : bodegas;
}

/** Rango de precio legible: «7 € – 50 €», «Desde 12 €» o null. */
export function rangoPrecio(lang: string, min: number | null, max: number | null): string | null {
  if (min == null) return null;
  const eur = (x: number) =>
    new Intl.NumberFormat(lang, {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: Number.isInteger(x) ? 0 : 2,
      maximumFractionDigits: Number.isInteger(x) ? 0 : 2,
    }).format(x);
  const a = Number(min);
  const b = max == null ? a : Number(max);
  return a === b ? eur(a) : `${eur(a)} – ${eur(b)}`;
}
