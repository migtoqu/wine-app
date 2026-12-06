import "server-only";
import type { SessionUser } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

// RGPD (derecho de acceso y portabilidad): todo lo que la app guarda del usuario,
// en JSON. Se lee con su sesión, así que la RLS solo devuelve sus filas.
// Incluye los nombres del catálogo junto a cada id para que el archivo se entienda solo.

export const EXPORT_VERSION = 1;

export async function exportarMisDatos(user: SessionUser) {
  const supabase = await createClient();
  const vino = "vino:vinos(slug, nombre, bodega:bodegas(nombre))";
  const [perfil, preferencias, favoritos, notas, valoraciones, cava, catas, listas, sugerencias] = await Promise.all([
    supabase.from("perfiles").select("nombre, idioma, tema, prefs_email, mayor_de_edad_confirmado, rol, ubicacion_lat, ubicacion_lng, ubicacion_nombre, created_at, updated_at").eq("id", user.id).maybeSingle(),
    supabase.from("preferencias_vino").select("tipos, crianzas, variedad_uva_ids, denominacion_ids, precio_min, precio_max, created_at, updated_at").maybeSingle(),
    supabase.from("favoritos").select(`created_at, ${vino}, bodega:bodegas(slug, nombre)`).order("created_at"),
    supabase
      .from("notas")
      .select(`texto, created_at, updated_at, ${vino}, anada:anadas(anio, vino:vinos(slug, nombre)), bodega:bodegas(slug, nombre)`)
      .order("created_at"),
    supabase.from("valoraciones").select(`puntuacion, created_at, updated_at, ${vino}`).order("created_at"),
    supabase.from("cava").select(`*, ${vino}`).order("created_at"),
    supabase
      .from("catas")
      .select("*, cata_bodegas(*, bodega:bodegas(slug, nombre)), cata_vinos(*, vino:vinos(slug, nombre))")
      .order("fecha"),
    supabase
      .from("listas")
      .select("nombre, descripcion, token_compartir, created_at, updated_at, lista_vinos(orden, created_at, vino:vinos(slug, nombre))")
      .order("created_at"),
    // Filtro explícito: un admin puede leer las de todos.
    supabase
      .from("sugerencias")
      .select("tipo, campo, nombre, bodega_nombre, url, texto, estado, respuesta, revisada_en, created_at, vino:vinos(slug, nombre), bodega:bodegas(slug, nombre)")
      .eq("usuario_id", user.id)
      .order("created_at"),
  ]);
  for (const [nombre, r] of Object.entries({ perfil, preferencias, favoritos, notas, valoraciones, cava, catas, listas, sugerencias })) {
    if (r.error) throw new Error(`exportarMisDatos(${nombre}): ${r.error.message}`);
  }
  return {
    formato: "wine-app/mis-datos",
    version: EXPORT_VERSION,
    exportado_en: new Date().toISOString(),
    cuenta: { id: user.id, email: user.email },
    perfil: perfil.data,
    preferencias_vino: preferencias.data,
    favoritos: favoritos.data,
    notas: notas.data,
    valoraciones: valoraciones.data,
    cava: cava.data,
    catas: catas.data,
    listas: listas.data,
    sugerencias: sugerencias.data,
  };
}
