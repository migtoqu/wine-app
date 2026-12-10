// Comparador de precios de la ficha de vino: elegir formato, ordenar ofertas, mínimos y serie
// del historial para la gráfica. Funciones puras (sin Supabase) para poder probarlas.
import type { Oferta, PuntoPrecio } from "./types";

export const FORMATO_POR_DEFECTO = 750;

/**
 * Botella suelta (no una caja de varias). Las cajas («Caja de 6», 89,40 €) no se comparan con
 * botellas: van aparte, con su precio por botella. Sin `unidades` (datos antiguos) es una botella.
 */
export const esBotellaSuelta = (o: { unidades?: number }) => (o.unidades ?? 1) === 1;

/** Formatos con ofertas de botella suelta, con 75 cl primero y el resto de menor a mayor. */
export function formatosDisponibles(ofertas: (Pick<Oferta, "formato_ml"> & { unidades?: number })[]): number[] {
  const set = [...new Set(ofertas.filter(esBotellaSuelta).map((o) => o.formato_ml))];
  return set.sort((a, b) =>
    a === FORMATO_POR_DEFECTO ? -1 : b === FORMATO_POR_DEFECTO ? 1 : a - b,
  );
}

/** Formato pedido en ?formato= si existe; si no, 75 cl o el primero disponible. */
export function pickFormato(raw: string | string[] | undefined, formatos: number[]): number | null {
  const v = Number(Array.isArray(raw) ? raw[0] : raw);
  if (Number.isInteger(v) && formatos.includes(v)) return v;
  return formatos[0] ?? null;
}

/** Botellas sueltas de un formato: primero las disponibles, después por precio y tienda. */
export function ofertasDelFormato(ofertas: Oferta[], formato: number | null): Oferta[] {
  return ofertas
    .filter((o) => o.formato_ml === formato && esBotellaSuelta(o))
    .sort(
      (a, b) =>
        Number(b.disponible) - Number(a.disponible) ||
        a.precio - b.precio ||
        a.tienda.nombre.localeCompare(b.tienda.nombre),
    );
}

export type ResumenPrecios = {
  /** Oferta disponible más barata ahora (null si no hay ninguna disponible). */
  minimoActual: Oferta | null;
  /** Precio más bajo registrado en el historial de estas ofertas y cuándo empezó. */
  minimoHistorico: { precio: number; desde: string } | null;
};

export function resumenPrecios(ofertas: Oferta[]): ResumenPrecios {
  const disponibles = ofertas.filter((o) => o.disponible);
  const minimoActual = disponibles.reduce<Oferta | null>((m, o) => (!m || o.precio < m.precio ? o : m), null);
  let minimoHistorico: ResumenPrecios["minimoHistorico"] = null;
  for (const o of ofertas) {
    for (const h of o.historial) {
      if (!minimoHistorico || h.precio < minimoHistorico.precio ||
          (h.precio === minimoHistorico.precio && h.desde < minimoHistorico.desde)) {
        minimoHistorico = { precio: h.precio, desde: h.desde };
      }
    }
  }
  return { minimoActual, minimoHistorico };
}

const DIA = 86_400_000;

/**
 * Serie del precio mínimo entre tiendas, un punto por día con cambios (yyyy-mm-dd UTC), desde el
 * primer tramo hasta `hoy`. En cada día cuenta el precio vigente de cada oferta al final del día.
 */
export function serieMinimo(ofertas: Oferta[], hoy?: Date): PuntoPrecio[] {
  const tramos = ofertas.flatMap((o) => o.historial);
  if (tramos.length === 0) return [];
  // La hora actual solo se lee si hace falta: sin ofertas la ficha se prerenderiza y
  // Cache Components no admite new Date() ahí.
  hoy ??= new Date();
  const dia = (t: string | number | Date) => Math.floor(new Date(t).getTime() / DIA);
  const inicio = Math.min(...tramos.map((t) => dia(t.desde)));
  const fin = Math.max(dia(hoy), ...tramos.map((t) => dia(t.desde)));
  // Días en los que algo cambia: inicios y finales de tramo.
  const cambios = new Set<number>([inicio]);
  for (const t of tramos) {
    cambios.add(dia(t.desde));
    if (t.hasta) cambios.add(dia(t.hasta));
  }
  const puntos: PuntoPrecio[] = [];
  for (const d of [...cambios].filter((d) => d <= fin).sort((a, b) => a - b)) {
    const finDia = (d + 1) * DIA - 1;
    const vigentes = tramos.filter(
      (t) => new Date(t.desde).getTime() <= finDia && (!t.hasta || new Date(t.hasta).getTime() > finDia),
    );
    if (vigentes.length === 0) continue;
    const precio = Math.min(...vigentes.map((t) => t.precio));
    if (puntos.at(-1)?.precio === precio) continue;
    puntos.push({ fecha: new Date(d * DIA).toISOString().slice(0, 10), precio });
  }
  return puntos;
}

/** Enlace a la tienda: con la plantilla de afiliación si la tienda la tiene. */
export function urlOferta(o: Pick<Oferta, "url"> & { tienda: { afiliacion_plantilla: string | null } }): string {
  const p = o.tienda.afiliacion_plantilla;
  return p ? p.replace("{url}", encodeURIComponent(o.url)) : o.url;
}

export type MejorPrecioHoy = {
  /** La oferta disponible más barata del formato. */
  oferta: Oferta;
  formato: number;
  /** Tiendas distintas con oferta disponible en ese formato. */
  tiendas: number;
  /** Precio más bajo de la tienda más cara (solo si hay 2 tiendas o más). */
  maximo: number | null;
  /** Diferencia con la más cara, en euros y en % (solo si es de al menos 1 €). */
  ahorro: { euros: number; porcentaje: number } | null;
};

/**
 * «Mejor precio hoy» de la cabecera de la ficha: la oferta disponible más barata en 75 cl
 * (o en el formato con más tiendas si no hay de 75 cl), cuántas tiendas lo venden y cuánto
 * se ahorra frente a la más cara. null si no hay ninguna oferta disponible.
 */
export function mejorPrecioHoy(ofertas: Oferta[]): MejorPrecioHoy | null {
  const disponibles = ofertas.filter((o) => o.disponible && esBotellaSuelta(o));
  if (disponibles.length === 0) return null;
  const porFormato = new Map<number, Oferta[]>();
  for (const o of disponibles) porFormato.set(o.formato_ml, [...(porFormato.get(o.formato_ml) ?? []), o]);
  const tiendasDe = (l: Oferta[]) => new Set(l.map((o) => o.tienda.slug)).size;
  const formato = porFormato.has(FORMATO_POR_DEFECTO)
    ? FORMATO_POR_DEFECTO
    : [...porFormato.keys()].sort((a, b) => tiendasDe(porFormato.get(b)!) - tiendasDe(porFormato.get(a)!) || a - b)[0];
  const lista = ofertasDelFormato(porFormato.get(formato)!, formato);
  const oferta = lista[0];
  const tiendas = tiendasDe(lista);
  // La más cara se mide con el precio más bajo de cada tienda: una misma tienda puede listar
  // lotes o estuches como 75 cl, y no son la alternativa real a la oferta más barata.
  const minimoPorTienda = new Map<string, number>();
  for (const o of lista) minimoPorTienda.set(o.tienda.slug, Math.min(o.precio, minimoPorTienda.get(o.tienda.slug) ?? Infinity));
  const maximo = tiendas > 1 ? Math.max(...minimoPorTienda.values()) : null;
  const diferencia = maximo === null ? 0 : Math.round((maximo - oferta.precio) * 100) / 100;
  const ahorro =
    maximo !== null && diferencia >= 1
      ? { euros: diferencia, porcentaje: Math.round((diferencia / maximo) * 100) }
      : null;
  return { oferta, formato, tiendas, maximo, ahorro };
}

/** Precio por botella de una caja, redondeado al céntimo. */
export const precioPorBotella = (o: Pick<Oferta, "precio" | "unidades">) => Math.round((o.precio / o.unidades) * 100) / 100;

/** Ofertas por caja: primero las disponibles, después por precio por botella y botellas. */
export function ofertasPorCaja(ofertas: Oferta[]): Oferta[] {
  return ofertas
    .filter((o) => !esBotellaSuelta(o))
    .sort(
      (a, b) =>
        Number(b.disponible) - Number(a.disponible) ||
        precioPorBotella(a) - precioPorBotella(b) ||
        a.unidades - b.unidades ||
        a.tienda.nombre.localeCompare(b.tienda.nombre),
    );
}
