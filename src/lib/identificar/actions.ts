"use server";

import { getCurrentUser } from "@/lib/auth/server";
import type { TipoVino } from "@/lib/catalog/types";
import { createClient } from "@/lib/supabase/server";
import { detectarAnada, limpiarTextoOcr, TEXTO_MAX, textoBuscable } from "./etiqueta";

// Busca en el catálogo los vinos que encajan con el texto leído de una
// etiqueta (identificar_etiqueta_v3). Solo viaja el texto: la foto no sale
// del dispositivo.

export type Coincidencia = {
  vinoSlug: string;
  vinoNombre: string;
  tipo: TipoVino;
  bodegaSlug: string;
  bodegaNombre: string;
  bodegaReconocida: boolean;
  denominacion: string | null;
  imagenUrl: string | null;
  imagenAlt: string | null;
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
  const filas = await buscar(supabase, limpio);
  if (!filas) return { status: "error", message: "generic" };
  const anada = detectarAnada(limpio);
  const extras = await extrasVinos(supabase, filas.map((r) => r.vino_id));
  // El texto leído ya no se enseña en la UI: queda en el log para afinar el
  // reconocimiento.
  console.info(
    "identificar_etiqueta",
    JSON.stringify({ texto: limpio, anada, coincidencias: filas.length }),
  );
  return {
    status: "ok",
    texto: limpio,
    anada,
    coincidencias: filas.map((r) => ({
      vinoSlug: r.vino_slug,
      vinoNombre: r.vino_nombre,
      tipo: r.tipo,
      bodegaSlug: r.bodega_slug,
      bodegaNombre: r.bodega_nombre,
      bodegaReconocida: r.bodega_reconocida,
      denominacion: extras.get(r.vino_id)?.denominacion ?? null,
      imagenUrl: extras.get(r.vino_id)?.imagenUrl ?? null,
      imagenAlt: extras.get(r.vino_id)?.imagenAlt ?? null,
    })),
  };
}

type Fila = {
  vino_id: string;
  vino_slug: string;
  vino_nombre: string;
  tipo: TipoVino;
  bodega_slug: string;
  bodega_nombre: string;
  bodega_reconocida: boolean;
};

// identificar_etiqueta_v3 (tres etapas: bodega, vinos de la bodega, búsqueda
// global por nombre) acierta más que la primera versión con el texto de
// tesseract; ver docs/research/escaner-algoritmos.md. Si falla (p. ej. la
// función aún no está en la base de datos), se usa la primera versión.
async function buscar(supabase: Awaited<ReturnType<typeof createClient>>, texto: string): Promise<Fila[] | null> {
  const v3 = await supabase.rpc("identificar_etiqueta_v3", { texto, limite: 8 });
  if (!v3.error) return v3.data ?? [];
  console.error("identificar_etiqueta_v3", v3.error.message);
  const v1 = await supabase.rpc("identificar_etiqueta", { texto, limite: 8 });
  if (!v1.error) return v1.data ?? [];
  console.error("identificar_etiqueta", v1.error.message);
  return null;
}

type ImagenCruda = { url: string; alt: string | null; principal: boolean; orden: number; estado_enlace: string };
type Extra = { denominacion: string | null; imagenUrl: string | null; imagenAlt: string | null };

// La foto de la botella y la D.O. para las tarjetas de resultado: la imagen
// principal del vino o, si no tiene, la de su añada más reciente. Si la
// consulta falla, las tarjetas salen sin foto (no es motivo para fallar).
async function extrasVinos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[],
): Promise<Map<string, Extra>> {
  const extras = new Map<string, Extra>();
  if (ids.length === 0) return extras;
  const campos = "url, alt, principal, orden, estado_enlace";
  const { data, error } = await supabase
    .from("vinos")
    .select(`id, denominacion:denominaciones(nombre), imagenes(${campos}), anadas(anio, imagenes(${campos}))`)
    .in("id", ids);
  if (error) {
    console.error("identificar_etiqueta extras", error.message);
    return extras;
  }
  const mejor = (imgs: ImagenCruda[] | null) =>
    (imgs ?? [])
      .filter((i) => i.estado_enlace !== "oculto")
      .sort((a, b) => Number(b.principal) - Number(a.principal) || a.orden - b.orden)[0] ?? null;
  for (const v of data ?? []) {
    const anadas = [...(v.anadas ?? [])].sort((a, b) => (b.anio ?? 0) - (a.anio ?? 0));
    const img = mejor(v.imagenes) ?? anadas.map((a) => mejor(a.imagenes)).find(Boolean) ?? null;
    extras.set(v.id, {
      denominacion: v.denominacion?.nombre ?? null,
      imagenUrl: img?.url ?? null,
      imagenAlt: img?.alt ?? null,
    });
  }
  return extras;
}
