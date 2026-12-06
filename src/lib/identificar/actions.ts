"use server";

import { getCurrentUser } from "@/lib/auth/server";
import type { TipoVino } from "@/lib/catalog/types";
import { createClient } from "@/lib/supabase/server";
import { detectarAnada, limpiarTextoOcr, TEXTO_MAX, textoBuscable } from "./etiqueta";

// Busca en el catálogo los vinos que encajan con el texto leído de una
// etiqueta. Solo viaja el texto: la foto no sale del dispositivo.

export type Coincidencia = {
  vinoSlug: string;
  vinoNombre: string;
  tipo: TipoVino;
  bodegaSlug: string;
  bodegaNombre: string;
  bodegaReconocida: boolean;
};

export type IdentificarResultado =
  | { status: "ok"; texto: string; anada: number | null; coincidencias: Coincidencia[] }
  | { status: "error"; message: "empty" | "auth" | "generic" };

export async function identificarEtiqueta(texto: unknown): Promise<IdentificarResultado> {
  if (typeof texto !== "string" || texto.length > TEXTO_MAX * 4) return { status: "error", message: "empty" };
  const limpio = limpiarTextoOcr(texto);
  if (!textoBuscable(limpio)) return { status: "error", message: "empty" };
  if (!(await getCurrentUser())) return { status: "error", message: "auth" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("identificar_etiqueta", { texto: limpio, limite: 8 });
  if (error) {
    console.error("identificar_etiqueta", error.message);
    return { status: "error", message: "generic" };
  }
  const anada = detectarAnada(limpio);
  // El texto leído ya no se enseña en la UI: queda en el log para afinar el
  // reconocimiento.
  console.info(
    "identificar_etiqueta",
    JSON.stringify({ texto: limpio, anada, coincidencias: data?.length ?? 0 }),
  );
  return {
    status: "ok",
    texto: limpio,
    anada,
    coincidencias: (data ?? []).map((r) => ({
      vinoSlug: r.vino_slug,
      vinoNombre: r.vino_nombre,
      tipo: r.tipo,
      bodegaSlug: r.bodega_slug,
      bodegaNombre: r.bodega_nombre,
      bodegaReconocida: r.bodega_reconocida,
    })),
  };
}
