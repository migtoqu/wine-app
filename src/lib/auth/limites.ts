import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { huella, ipDe } from "./huella";

// Límite de intentos propio delante de Supabase Auth (ver la migración
// limites_acceso): Supabase ve la IP del servidor, no la del visitante.

type Accion = "login" | "registro" | "recuperar";

/** Máximo de intentos por ventana. La IP es más generosa: varios amigos pueden compartir red. */
const LIMITES: Record<Accion, { ip: number; email?: number; segundos: number }> = {
  login: { ip: 20, email: 8, segundos: 15 * 60 },
  registro: { ip: 10, segundos: 60 * 60 },
  recuperar: { ip: 10, email: 3, segundos: 60 * 60 },
};

/**
 * Cuenta un intento y dice si se puede seguir. Si la BD falla, deja pasar: el
 * límite de Supabase sigue estando detrás.
 */
export async function dentroDelLimite(accion: Accion, email?: string): Promise<boolean> {
  const limite = LIMITES[accion];
  const ip = ipDe(await headers());
  const claves: { clave: string; maximo: number }[] = [];
  if (ip) claves.push({ clave: `${accion}:ip:${huella(ip)}`, maximo: limite.ip });
  if (email && limite.email) claves.push({ clave: `${accion}:email:${huella(email)}`, maximo: limite.email });
  if (!claves.length) return true;

  const supabase = await createClient();
  const resultados = await Promise.all(
    claves.map(({ clave, maximo }) =>
      supabase.rpc("consumir_limite", { p_clave: clave, p_maximo: maximo, p_segundos: limite.segundos }),
    ),
  );
  return resultados.every((r) => r.error || r.data !== false);
}
