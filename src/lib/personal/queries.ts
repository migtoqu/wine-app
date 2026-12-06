import "server-only";
import { getCurrentUser } from "@/lib/auth/server";
import type { VinoListItem } from "@/lib/catalog/types";
import type { Referencia } from "@/lib/map/geo";
import type { LoteCava } from "./cava";
import { createClient } from "@/lib/supabase/server";

// Lecturas del espacio personal. Usan el cliente con la sesión del usuario, así
// que la RLS devuelve solo sus filas; no están cacheadas (dependen de cookies).

export type PersonalState = {
  signedIn: boolean;
  favorite: boolean;
  // Texto de la nota por clave (la de la propia entidad o, en vinos, por añada).
  note: string | null;
  anadaNotes: Record<string, string>;
};

const SIGNED_OUT: PersonalState = { signedIn: false, favorite: false, note: null, anadaNotes: {} };

export async function getVinoPersonal(vinoId: string, anadaIds: string[]): Promise<PersonalState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const supabase = await createClient();
  const [fav, nota, anadas] = await Promise.all([
    supabase.from("favoritos").select("id").eq("vino_id", vinoId).maybeSingle(),
    supabase.from("notas").select("texto").eq("vino_id", vinoId).maybeSingle(),
    anadaIds.length
      ? supabase.from("notas").select("anada_id, texto").in("anada_id", anadaIds)
      : { data: [], error: null },
  ]);
  return {
    signedIn: true,
    favorite: Boolean(fav.data),
    note: nota.data?.texto ?? null,
    anadaNotes: Object.fromEntries(
      (anadas.data ?? []).flatMap((n) => (n.anada_id ? [[n.anada_id, n.texto]] : [])),
    ),
  };
}

export type ValoracionVino = {
  // La del usuario (null si no ha valorado).
  mia: number | null;
  // Media de la comunidad (redondeada a una décima) y número de valoraciones.
  media: number | null;
  num: number;
};

// Valoración del usuario y media de la comunidad. Sin sesión, null (la media
// solo la ven los usuarios con sesión, como el resto del espacio personal).
export async function getValoracionVino(vinoId: string): Promise<ValoracionVino | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [mia, media] = await Promise.all([
    supabase.from("valoraciones").select("puntuacion").eq("vino_id", vinoId).maybeSingle(),
    supabase.rpc("valoracion_comunidad", { p_vino: vinoId }).single(),
  ]);
  return {
    mia: mia.data?.puntuacion ?? null,
    media: media.data?.media == null ? null : Number(media.data.media),
    num: media.data?.num ?? 0,
  };
}

export async function getBodegaPersonal(bodegaId: string): Promise<PersonalState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;
  const supabase = await createClient();
  const [fav, nota] = await Promise.all([
    supabase.from("favoritos").select("id").eq("bodega_id", bodegaId).maybeSingle(),
    supabase.from("notas").select("texto").eq("bodega_id", bodegaId).maybeSingle(),
  ]);
  return { signedIn: true, favorite: Boolean(fav.data), note: nota.data?.texto ?? null, anadaNotes: {} };
}

export type FavoritoItem = {
  id: string;
  created_at: string;
  vino: {
    slug: string;
    nombre: string;
    tipo: string;
    bodega: { slug: string; nombre: string };
  } | null;
  bodega: { slug: string; nombre: string; municipio: string | null; provincia: string | null } | null;
};

export async function getFavoritos(): Promise<FavoritoItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("favoritos")
    .select(
      `id, created_at,
       vino:vinos(slug, nombre, tipo, bodega:bodegas!inner(slug, nombre)),
       bodega:bodegas(slug, nombre, municipio, provincia)`,
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`getFavoritos: ${error.message}`);
  return data;
}

export type NotaItem = {
  id: string;
  texto: string;
  updated_at: string;
  vino: { slug: string; nombre: string } | null;
  anada: { anio: number | null; vino: { slug: string; nombre: string } } | null;
  bodega: { slug: string; nombre: string } | null;
};

export async function getNotasRecientes(limit = 20): Promise<NotaItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notas")
    .select(
      `id, texto, updated_at,
       vino:vinos(slug, nombre),
       anada:anadas(anio, vino:vinos!inner(slug, nombre)),
       bodega:bodegas(slug, nombre)`,
    )
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`getNotasRecientes: ${error.message}`);
  return data;
}

// --- Mi cava -----------------------------------------------------------------

export type CavaLote = {
  id: string;
  vino_id: string | null;
  anada_id: string | null;
  bodega_id: string | null;
  nombre: string;
  bodega_nombre: string | null;
  anio: number | null;
  cantidad: number;
  formato_ml: number;
  precio_compra: number | null;
  fecha_compra: string | null;
  tienda: string | null;
  ubicacion: string | null;
  beber_desde: number | null;
  beber_hasta: number | null;
  notas: string | null;
  foto_path: string | null;
  foto_url: string | null;
  updated_at: string;
  vino: { slug: string } | null;
  bodega: { slug: string } | null;
};

const CAVA_COLUMNS = `id, vino_id, anada_id, bodega_id, nombre, bodega_nombre, anio, cantidad, formato_ml,
  precio_compra, fecha_compra, tienda, ubicacion, beber_desde, beber_hasta, notas, foto_path, updated_at,
  vino:vinos(slug), bodega:bodegas(slug)`;

export const CAVA_FOTOS_BUCKET = "cava-fotos";

// URLs firmadas (1 h) de las fotos de los lotes; el bucket es privado.
async function withFotos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  lotes: Omit<CavaLote, "foto_url">[],
): Promise<CavaLote[]> {
  const paths = lotes.flatMap((l) => (l.foto_path ? [l.foto_path] : []));
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage.from(CAVA_FOTOS_BUCKET).createSignedUrls(paths, 3600);
    for (const s of data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return lotes.map((l) => ({ ...l, foto_url: l.foto_path ? (urls.get(l.foto_path) ?? null) : null }));
}

export async function getCava(): Promise<CavaLote[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cava")
    .select(CAVA_COLUMNS)
    .order("updated_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`getCava: ${error.message}`);
  return withFotos(supabase, data);
}

export async function getCavaLote(id: string): Promise<CavaLote | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("cava").select(CAVA_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`getCavaLote: ${error.message}`);
  return data ? (await withFotos(supabase, [data]))[0] : null;
}

// Botellas que el usuario ya tiene de un vino (para la ficha).
export async function getCavaDeVino(vinoId: string): Promise<number | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("cava").select("cantidad").eq("vino_id", vinoId);
  return (data ?? []).reduce((sum, l) => sum + l.cantidad, 0);
}

// --- Diario de catas -----------------------------------------------------------

export type CataResumen = {
  id: string;
  fecha: string;
  titulo: string | null;
  lugar: string | null;
  bodegas: { nombre: string; orden: number }[];
  vinos: { nombre: string; valoracion: number | null; orden: number }[];
};

export async function getCatas(): Promise<CataResumen[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("catas")
    .select(
      `id, fecha, titulo, lugar,
       bodegas:cata_bodegas(nombre, orden),
       vinos:cata_vinos(nombre, valoracion, orden)`,
    )
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`getCatas: ${error.message}`);
  return data.map((c) => ({
    ...c,
    bodegas: [...c.bodegas].sort((a, b) => a.orden - b.orden),
    vinos: [...c.vinos].sort((a, b) => a.orden - b.orden),
  }));
}

export type CataVino = {
  id: string;
  vino_id: string | null;
  bodega_id: string | null;
  nombre: string;
  bodega_nombre: string | null;
  anio: number | null;
  comentario: string | null;
  valoracion: number | null;
  orden: number;
  vino: { slug: string } | null;
  bodega: { slug: string } | null;
};

export type CataDetalle = {
  id: string;
  fecha: string;
  titulo: string | null;
  lugar: string | null;
  notas: string | null;
  foto_path: string | null;
  // URL firmada (1 h) de la foto; el bucket es privado.
  foto_url: string | null;
  bodegas: { id: string; bodega_id: string | null; nombre: string; orden: number; bodega: { slug: string } | null }[];
  vinos: CataVino[];
};

export async function getCata(id: string): Promise<CataDetalle | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("catas")
    .select(
      `id, fecha, titulo, lugar, notas, foto_path,
       bodegas:cata_bodegas(id, bodega_id, nombre, orden, bodega:bodegas(slug)),
       vinos:cata_vinos(id, vino_id, bodega_id, nombre, bodega_nombre, anio, comentario, valoracion, orden,
         vino:vinos(slug), bodega:bodegas(slug))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getCata: ${error.message}`);
  if (!data) return null;
  const foto_url = data.foto_path
    ? ((await supabase.storage.from(CAVA_FOTOS_BUCKET).createSignedUrl(data.foto_path, 3600)).data?.signedUrl ?? null)
    : null;
  return {
    ...data,
    foto_url,
    bodegas: [...data.bodegas].sort((a, b) => a.orden - b.orden),
    vinos: [...data.vinos].sort((a, b) => a.orden - b.orden),
  };
}

export type NotaCataVino = {
  id: string;
  anio: number | null;
  comentario: string | null;
  valoracion: number | null;
  cata: { id: string; fecha: string; titulo: string | null; lugar: string | null };
};

// Lo apuntado de un vino en el diario («Notas de la cata» de la ficha). Sin
// sesión, null.
export async function getNotasCataDeVino(vinoId: string): Promise<NotaCataVino[] | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cata_vinos")
    .select("id, anio, comentario, valoracion, cata:catas!inner(id, fecha, titulo, lugar)")
    .eq("vino_id", vinoId)
    .limit(100);
  if (error) return [];
  return [...data].sort((a, b) => b.cata.fecha.localeCompare(a.cata.fecha));
}

export type ValoracionItem = {
  id: string;
  puntuacion: number;
  updated_at: string;
  vino: { slug: string; nombre: string; bodega: { nombre: string } };
};

// Valoraciones del usuario, las más recientes primero.
export async function getMisValoraciones(): Promise<ValoracionItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("valoraciones")
    .select("id, puntuacion, updated_at, vino:vinos!inner(slug, nombre, bodega:bodegas!inner(nombre))")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`getMisValoraciones: ${error.message}`);
  return data;
}


// Lotes de Mi cava de estos vinos, también los vacíos (para «Descontar de Mi cava» en una cata).
export async function getLotesCava(vinoIds: string[]): Promise<LoteCava[]> {
  if (vinoIds.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cava")
    .select("id, vino_id, anio, cantidad")
    .in("vino_id", vinoIds);
  if (error) return [];
  return data.flatMap((l) => (l.vino_id ? [{ ...l, vino_id: l.vino_id }] : []));
}

export type CataDeBodega = {
  id: string;
  fecha: string;
  titulo: string | null;
  lugar: string | null;
  vinos: { id: string; nombre: string; anio: number | null; valoracion: number | null; comentario: string | null }[];
};

// Catas del usuario en las que estuvo la bodega o se cató alguno de sus vinos. Sin sesión, null.
export async function getCatasDeBodega(bodegaId: string): Promise<CataDeBodega[] | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [porBodega, porVino] = await Promise.all([
    supabase.from("cata_bodegas").select("cata_id").eq("bodega_id", bodegaId).limit(200),
    supabase.from("cata_vinos").select("cata_id").eq("bodega_id", bodegaId).limit(500),
  ]);
  const ids = [...new Set([...(porBodega.data ?? []), ...(porVino.data ?? [])].map((r) => r.cata_id))];
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("catas")
    .select("id, fecha, titulo, lugar, vinos:cata_vinos(id, nombre, anio, valoracion, comentario, bodega_id, orden)")
    .in("id", ids)
    .order("fecha", { ascending: false })
    .limit(50);
  if (error) return [];
  return data.map(({ vinos, ...c }) => ({
    ...c,
    vinos: [...vinos]
      .filter((v) => v.bodega_id === bodegaId)
      .sort((a, b) => a.orden - b.orden)
      .map(({ id, nombre, anio, valoracion, comentario }) => ({ id, nombre, anio, valoracion, comentario })),
  }));
}

// --- Listas ----------------------------------------------------------------------

export type ListaResumen = {
  id: string;
  nombre: string;
  descripcion: string | null;
  compartida: boolean;
  num_vinos: number;
  updated_at: string;
};

export async function getListas(): Promise<ListaResumen[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listas")
    .select("id, nombre, descripcion, token_compartir, updated_at, lista_vinos(count)")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`getListas: ${error.message}`);
  return data.map((l) => ({
    id: l.id,
    nombre: l.nombre,
    descripcion: l.descripcion,
    compartida: l.token_compartir !== null,
    num_vinos: l.lista_vinos[0]?.count ?? 0,
    updated_at: l.updated_at,
  }));
}

export type ListaVino = {
  vino_id: string;
  orden: number;
  vino: {
    slug: string;
    nombre: string;
    tipo: string;
    bodega: { slug: string; nombre: string };
    denominacion: { nombre: string } | null;
  };
};

export type ListaDetalle = {
  id: string;
  nombre: string;
  descripcion: string | null;
  token_compartir: string | null;
  vinos: ListaVino[];
};

export async function getLista(id: string): Promise<ListaDetalle | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listas")
    .select(
      `id, nombre, descripcion, token_compartir,
       vinos:lista_vinos(vino_id, orden, created_at,
         vino:vinos!inner(slug, nombre, tipo, bodega:bodegas!inner(slug, nombre), denominacion:denominaciones(nombre)))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getLista: ${error.message}`);
  if (!data) return null;
  const vinos = [...data.vinos].sort((a, b) => a.orden - b.orden || a.created_at.localeCompare(b.created_at));
  return { ...data, vinos: vinos.map((v) => ({ vino_id: v.vino_id, orden: v.orden, vino: v.vino })) };
}

// Listas del usuario y si este vino está en cada una (para «Añadir a lista»). Sin sesión, null.
export async function getListasConVino(vinoId: string): Promise<{ id: string; nombre: string; contiene: boolean }[] | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [listas, con] = await Promise.all([
    supabase.from("listas").select("id, nombre").order("updated_at", { ascending: false }).limit(200),
    supabase.from("lista_vinos").select("lista_id").eq("vino_id", vinoId),
  ]);
  if (listas.error) return [];
  const ids = new Set((con.data ?? []).map((r) => r.lista_id));
  return listas.data.map((l) => ({ id: l.id, nombre: l.nombre, contiene: ids.has(l.id) }));
}

// --- Recomendaciones -----------------------------------------------------------

export type Recomendacion = VinoListItem & {
  motivo: "bodega" | "denominacion" | "variedad";
  motivo_nombre: string | null;
};

// Vinos sugeridos por reglas a partir de los gustos del usuario (ver la
// migración 20261206120000_recomendaciones.sql). Vacío si aún no hay señales.
export async function getRecomendaciones(limite = 8): Promise<Recomendacion[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("recomendaciones_vinos", { p_limite: limite });
  if (error) throw new Error(`recomendaciones_vinos: ${error.message}`);
  return data.map((r) => ({
    ...r,
    anios: r.anios,
    relevancia: null,
    total: data.length,
    precio_desde: r.precio_desde === null ? null : Number(r.precio_desde),
    motivo: r.motivo as Recomendacion["motivo"],
  }));
}

// --- Sugerencias -----------------------------------------------------------------

export type SugerenciaItem = {
  id: string;
  tipo: string;
  campo: string | null;
  nombre: string | null;
  bodega_nombre: string | null;
  url: string | null;
  texto: string;
  estado: string;
  respuesta: string | null;
  created_at: string;
  vino: { slug: string; nombre: string } | null;
  bodega: { slug: string; nombre: string } | null;
};

// Las del usuario (filtro explícito: un admin puede leer las de todos).
export async function getMisSugerencias(usuarioId: string): Promise<SugerenciaItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sugerencias")
    .select(
      `id, tipo, campo, nombre, bodega_nombre, url, texto, estado, respuesta, created_at,
       vino:vinos(slug, nombre), bodega:bodegas(slug, nombre)`,
    )
    .eq("usuario_id", usuarioId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`getMisSugerencias: ${error.message}`);
  return data;
}

// --- Ubicación de referencia --------------------------------------------------------

export async function getUbicacionReferencia(): Promise<Referencia | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("perfiles")
    .select("ubicacion_lat, ubicacion_lng, ubicacion_nombre")
    .eq("id", user.id)
    .maybeSingle();
  if (data?.ubicacion_lat == null || data.ubicacion_lng == null) return null;
  return { lat: Number(data.ubicacion_lat), lng: Number(data.ubicacion_lng), nombre: data.ubicacion_nombre };
}
