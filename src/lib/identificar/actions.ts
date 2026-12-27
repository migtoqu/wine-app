"use server";

import { getCurrentUser } from "@/lib/auth/server";
import type { TipoVino } from "@/lib/catalog/types";
import { createClient } from "@/lib/supabase/server";
import { combinarCandidatos, type Via } from "./combinar";
import { conEquivalencias, detectarAnada, limpiarTextoOcr, TEXTO_MAX, textoBuscable } from "./etiqueta";

// Busca en el catálogo los vinos que encajan con una etiqueta por dos vías a
// la vez: el texto leído (identificar_etiqueta_v4) y el parecido de la foto
// con las del catálogo (identificar_por_imagenes, con las huellas que calcula
// el navegador). Junta las dos listas con combinarCandidatos(). Solo viajan el
// texto y las huellas: la foto no sale del dispositivo.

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
  // Por qué vía salió: texto de la etiqueta, parecido de la foto o ambas.
  via: Via;
};

export type IdentificarResultado =
  | { status: "ok"; texto: string; anada: number | null; coincidencias: Coincidencia[] }
  | { status: "error"; message: "empty" | "auth" | "generic" };

const DIMENSION = 768;

const HUELLAS_MAX = 4;
// Candidatos que da cada vía antes de juntarlas.
const CANDIDATOS = 60;

function huellasValidas(h: unknown): h is number[][] {
  return (
    Array.isArray(h) &&
    h.length > 0 &&
    h.length <= HUELLAS_MAX &&
    h.every(
      (e) => Array.isArray(e) && e.length === DIMENSION && e.every((x) => typeof x === "number" && Number.isFinite(x)),
    )
  );
}

export async function identificarEtiqueta(texto: unknown, huellas?: unknown): Promise<IdentificarResultado> {
  if (typeof texto !== "string" || texto.length > TEXTO_MAX * 4) return { status: "error", message: "empty" };
  const limpio = limpiarTextoOcr(texto);
  const conTexto = textoBuscable(limpio);
  const conImagen = huellasValidas(huellas);
  if (!conTexto && !conImagen) return { status: "error", message: "empty" };
  if (!(await getCurrentUser())) return { status: "error", message: "auth" };

  const supabase = await createClient();
  const [porTexto, porImagen] = await Promise.all([
    conTexto ? buscar(supabase, limpio) : Promise.resolve([]),
    conImagen ? buscarPorImagen(supabase, huellas) : Promise.resolve([]),
  ]);
  // Si una vía falla, se sigue con la otra; solo es error si fallan las dos.
  if (!porTexto && !porImagen) return { status: "error", message: "generic" };
  const filas = combinarCandidatos(porTexto ?? [], porImagen ?? [], 8);
  const anada = conTexto ? detectarAnada(limpio) : null;
  const extras = await extrasVinos(supabase, filas.map((r) => r.vino_id));
  // El texto leído ya no se enseña en la UI: queda en el log para afinar el
  // reconocimiento.
  console.info(
    "identificar_etiqueta",
    JSON.stringify({
      texto: limpio,
      anada,
      texto_resultados: porTexto?.length ?? null,
      imagen_resultados: porImagen?.length ?? null,
      vias: filas.map((r) => r.via),
    }),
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
      via: r.via,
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
  puntuacion: number;
};

// La base de datos gratuita va a ratos muy lenta y cancela la consulta (57014)
// aunque lo normal sea menos de un segundo. Se intenta una vez más: vale más
// esperar que quedarse sin una de las dos vías.
const CANCELADA = "57014";
async function conReintento<R extends { error: { code: string } | null }>(consulta: () => PromiseLike<R>): Promise<R> {
  const r = await consulta();
  return r.error?.code === CANCELADA ? consulta() : r;
}

// Todos los vinos compiten por lo que la etiqueta dice de ellos: ver
// identificar_etiqueta_v4 y docs/research/escaner-algoritmos.md.
async function buscar(supabase: Awaited<ReturnType<typeof createClient>>, texto: string): Promise<Fila[] | null> {
  const r = await conReintento(() =>
    supabase.rpc("identificar_etiqueta_v4", { texto: conEquivalencias(texto), limite: CANDIDATOS }),
  );
  if (!r.error) return r.data ?? [];
  console.error("identificar_etiqueta_v4", r.error.message);
  return null;
}

// Parecido de imagen. Si falla, devuelve null y el escáner sigue solo con el
// texto.
async function buscarPorImagen(
  supabase: Awaited<ReturnType<typeof createClient>>,
  huellas: number[][],
): Promise<Fila[] | null> {
  const r = await conReintento(() =>
    supabase.rpc("identificar_por_imagenes", { embeddings: huellas, limite: CANDIDATOS }),
  );
  if (!r.error) return r.data ?? [];
  console.error("identificar_por_imagenes", r.error.message);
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
