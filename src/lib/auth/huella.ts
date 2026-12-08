import { createHash } from "node:crypto";

// Piezas puras del límite de intentos (limites.ts), aparte para poder probarlas.

/** IP del visitante. En Vercel, x-forwarded-for la pone la propia plataforma. */
export function ipDe(h: Pick<Headers, "get">): string | null {
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim();
  return ip || null;
}

/** Huella corta: nunca se guarda la IP ni el email. */
export function huella(valor: string): string {
  return createHash("sha256").update(`wine-app:${valor.trim().toLowerCase()}`).digest("base64url").slice(0, 32);
}
