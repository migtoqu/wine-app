// Listas personalizadas: validación y utilidades puras (sin Supabase ni Next).
// Los límites son los de la tabla (20261204130000_listas.sql).

export const LISTA_NOMBRE_MAX = 100;
export const LISTA_DESCRIPCION_MAX = 1000;
export const LISTA_MAX_VINOS = 500;

export type ListaErrorKey = "required" | "tooLong";
export type ListaInput = { nombre: string; descripcion: string | null };

function clean(value: unknown): string {
  return (typeof value === "string" ? value : "").replace(/\r\n?/g, "\n").trim();
}

export function validateLista(
  nombre: unknown,
  descripcion: unknown,
): { ok: true; data: ListaInput } | { ok: false; errors: Partial<Record<"nombre" | "descripcion", ListaErrorKey>> } {
  const n = clean(nombre).replace(/\s+/g, " ");
  const d = clean(descripcion);
  const errors: Partial<Record<"nombre" | "descripcion", ListaErrorKey>> = {};
  if (n === "") errors.nombre = "required";
  else if (n.length > LISTA_NOMBRE_MAX) errors.nombre = "tooLong";
  if (d.length > LISTA_DESCRIPCION_MAX) errors.descripcion = "tooLong";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { nombre: n, descripcion: d === "" ? null : d } };
}

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

export function isShareToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_RE.test(value);
}

// Nuevo orden al mover un vino una posición arriba (-1) o abajo (+1). Devuelve
// los ids en el orden nuevo, o null si no se puede mover.
export function moverEnLista(ids: string[], id: string, delta: -1 | 1): string[] | null {
  const i = ids.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  const out = [...ids];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
