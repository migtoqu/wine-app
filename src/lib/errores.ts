// Registro de errores de la web en Supabase (tabla errores_web, vía la función
// registrar_error_web). Sirve en el servidor (instrumentation.ts) y en el navegador
// (pantallas de error). Solo en producción, y nunca lanza: si el registro falla, se
// pierde ese aviso pero la página sigue igual.

export interface ErrorWeb {
  origen: "servidor" | "cliente";
  mensaje: string;
  ruta?: string;
  tipo?: string;
  digest?: string;
}

/** Errores de control de Next (redirect, notFound…) que no son fallos. */
const CONTROL = /^(NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/;

export function esErrorDeControl(digest: string | undefined): boolean {
  return !!digest && CONTROL.test(digest);
}

export function datosDeError(err: unknown): { mensaje: string; digest?: string } {
  const mensaje = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const digest =
    typeof err === "object" && err !== null && "digest" in err && err.digest != null ? String(err.digest) : undefined;
  return { mensaje, digest };
}

/**
 * Fallo al cargar un trozo de JavaScript: pasa cuando la pestaña se abrió antes de un despliegue y
 * pide un archivo que ya no existe. Recargar la página lo arregla.
 */
export function esErrorDeChunk(err: unknown): boolean {
  const { mensaje } = datosDeError(err);
  return /ChunkLoadError|Loading (?:CSS )?chunk [\w-]+ failed|Failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(mensaje);
}

export async function registrarErrorWeb(e: ErrorWeb): Promise<void> {
  if (process.env.NODE_ENV !== "production" || esErrorDeControl(e.digest)) return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/rpc/registrar_error_web`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_origen: e.origen,
        p_mensaje: e.mensaje,
        p_ruta: e.ruta ?? null,
        p_tipo: e.tipo ?? null,
        p_digest: e.digest ?? null,
      }),
      keepalive: true,
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Sin red o Supabase caído: no hay a dónde avisar.
  }
}
