// Lógica pura de la analítica de clics (sin datos personales: solo contadores por día).
// El registro lo hace la función SQL registrar_clic; el panel lee analitica_resumen.

export const TIPOS_METRICA = ["tienda", "web_bodega", "reserva", "ficha_vino", "ficha_bodega"] as const;
export type TipoMetrica = (typeof TIPOS_METRICA)[number];

export const TIPOS_CLIC: readonly TipoMetrica[] = ["tienda", "web_bodega", "reserva"];
export const TIPOS_VISITA: readonly TipoMetrica[] = ["ficha_vino", "ficha_bodega"];

export function esTipoMetrica(v: unknown): v is TipoMetrica {
  return typeof v === "string" && (TIPOS_METRICA as readonly string[]).includes(v);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Rastreadores y navegadores automáticos: no cuentan como personas. */
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|monitor/i;

export function esBot(userAgent: string | undefined, webdriver?: boolean): boolean {
  return Boolean(webdriver) || !userAgent || BOT.test(userAgent);
}

export function datosDeClic(
  el: { dataset: Record<string, string | undefined> } | null,
): { tipo: TipoMetrica; id: string } | null {
  if (!el) return null;
  const { clic, clicId } = el.dataset;
  if (!esTipoMetrica(clic) || !clicId || !UUID.test(clicId)) return null;
  return { tipo: clic, id: clicId };
}

export type FilaDia = { dia: string; tipo: TipoMetrica; veces: number };
export type DiaMetricas = Record<TipoMetrica, number> & { dia: string; total: number };

/** Fecha (AAAA-MM-DD) de hoy en Madrid, el mismo día que usa la base de datos. */
export function hoyMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora);
}

/** Los últimos `dias` días hasta `hoy` (incluido), con ceros donde no hubo nada. */
export function rellenarDias(filas: FilaDia[], dias: number, hoy: string): DiaMetricas[] {
  const fin = Date.parse(`${hoy}T00:00:00Z`);
  const porDia = new Map<string, DiaMetricas>();
  for (let i = dias - 1; i >= 0; i--) {
    const dia = new Date(fin - i * 86_400_000).toISOString().slice(0, 10);
    porDia.set(dia, { dia, tienda: 0, web_bodega: 0, reserva: 0, ficha_vino: 0, ficha_bodega: 0, total: 0 });
  }
  for (const f of filas) {
    const d = porDia.get(f.dia);
    if (!d || !esTipoMetrica(f.tipo)) continue;
    d[f.tipo] += f.veces;
    d.total += f.veces;
  }
  return [...porDia.values()];
}

export function totalesPorTipo(dias: DiaMetricas[]): Record<TipoMetrica, number> {
  const t = { tienda: 0, web_bodega: 0, reserva: 0, ficha_vino: 0, ficha_bodega: 0 };
  for (const d of dias) for (const k of TIPOS_METRICA) t[k] += d[k];
  return t;
}

export type ResumenAnalitica = {
  por_dia: FilaDia[];
  top_tiendas: { id: string; nombre: string; veces: number }[];
  top_bodegas: { id: string; nombre: string; clics: number; visitas: number }[];
  top_vinos: { id: string; nombre: string; slug: string | null; veces: number }[];
};

/** Acepta solo 30 o 90 (rango del panel); cualquier otra cosa vale 30. */
export function rangoDias(v: string | undefined): 30 | 90 {
  return v === "90" ? 90 : 30;
}

/** Porcentaje 0–100 de `v` sobre `max` (para las barras), con mínimo visible si v > 0. */
export function alturaBarra(v: number, max: number): number {
  if (v <= 0 || max <= 0) return 0;
  return Math.max(4, Math.round((v / max) * 100));
}

/** Resumen vacío (sin datos o sin permiso) y normalización de lo que devuelve la RPC. */
export function normalizarResumen(data: unknown): ResumenAnalitica {
  const d = (typeof data === "object" && data !== null ? data : {}) as Partial<ResumenAnalitica>;
  return {
    por_dia: d.por_dia ?? [],
    top_tiendas: d.top_tiendas ?? [],
    top_bodegas: d.top_bodegas ?? [],
    top_vinos: d.top_vinos ?? [],
  };
}
