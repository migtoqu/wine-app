// Lógica pura de la métrica de liquidez de precios (RPC liquidez_precios, solo admin).

export type Reparto = { cero: number; una: number; dos: number; tres_o_mas: number };
export type RepartoVistos = Reparto & { total: number };

export type ResumenLiquidez = {
  total: number;
  reparto: Reparto;
  reparto_75: Reparto;
  reparto_vistos: RepartoVistos;
  por_tienda: { id: string; nombre: string; ofertas: number; vinos: number }[];
  mas_vistos: { id: string; nombre: string; slug: string | null; tiendas: number; visitas: number }[];
  mas_premiados: { id: string; nombre: string; slug: string | null; tiendas: number; premios: number }[];
};

const REPARTO_VACIO: Reparto = { cero: 0, una: 0, dos: 0, tres_o_mas: 0 };

function reparto(v: unknown): Reparto {
  const r = (typeof v === "object" && v !== null ? v : {}) as Partial<Reparto>;
  return {
    cero: Number(r.cero ?? 0),
    una: Number(r.una ?? 0),
    dos: Number(r.dos ?? 0),
    tres_o_mas: Number(r.tres_o_mas ?? 0),
  };
}

/** Resumen vacío (sin datos o sin permiso) y normalización de lo que devuelve la RPC. */
export function normalizarLiquidez(data: unknown): ResumenLiquidez {
  const d = (typeof data === "object" && data !== null ? data : {}) as Partial<ResumenLiquidez>;
  const vistos = reparto(d.reparto_vistos);
  return {
    total: Number(d.total ?? 0),
    reparto: reparto(d.reparto ?? REPARTO_VACIO),
    reparto_75: reparto(d.reparto_75),
    reparto_vistos: { ...vistos, total: Number((d.reparto_vistos as Partial<RepartoVistos> | undefined)?.total ?? 0) },
    por_tienda: d.por_tienda ?? [],
    mas_vistos: d.mas_vistos ?? [],
    mas_premiados: d.mas_premiados ?? [],
  };
}

/** Porcentaje entero 0–100 de `parte` sobre `total` (0 si no hay total). */
export function porcentaje(parte: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((parte / total) * 100);
}

/** Vinos con al menos una tienda (con precio) en un reparto. */
export function conPrecio(r: Reparto): number {
  return r.una + r.dos + r.tres_o_mas;
}
