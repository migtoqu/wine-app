// Sugerencias de los usuarios: validación pura (sin Supabase ni Next).
// Los límites son los de la tabla (20261206130000_sugerencias.sql).

export const TIPOS_SUGERENCIA = ["correccion", "vino_nuevo", "bodega_nueva"] as const;
export type TipoSugerencia = (typeof TIPOS_SUGERENCIA)[number];

export const CAMPOS_VINO = ["nombre", "tipo", "denominacion", "uvas", "anadas", "precio", "imagen", "otro"] as const;
export const CAMPOS_BODEGA = ["nombre", "denominacion", "contacto", "ubicacion", "enoturismo", "imagen", "otro"] as const;
export const CAMPOS_SUGERENCIA = [...new Set([...CAMPOS_VINO, ...CAMPOS_BODEGA])] as const;
export type CampoSugerencia = (typeof CAMPOS_SUGERENCIA)[number];

export const ESTADOS_SUGERENCIA = ["pendiente", "aceptada", "rechazada"] as const;
export type EstadoSugerencia = (typeof ESTADOS_SUGERENCIA)[number];

export const SUGERENCIA_TEXTO_MAX = 2000;
export const SUGERENCIA_NOMBRE_MAX = 200;
export const SUGERENCIA_URL_MAX = 500;
export const SUGERENCIA_RESPUESTA_MAX = 1000;

export type SugerenciaErrorKey = "required" | "tooLong" | "invalid";
export type SugerenciaCampoForm = "campo" | "nombre" | "bodega_nombre" | "url" | "texto";

export type SugerenciaInput = {
  tipo: TipoSugerencia;
  campo: CampoSugerencia | null;
  nombre: string | null;
  bodega_nombre: string | null;
  url: string | null;
  texto: string;
};

function clean(value: unknown): string {
  return (typeof value === "string" ? value : "").replace(/\r\n?/g, "\n").trim();
}

function oneLine(value: unknown): string {
  return clean(value).replace(/\s+/g, " ");
}

export function isTipoSugerencia(value: unknown): value is TipoSugerencia {
  return typeof value === "string" && (TIPOS_SUGERENCIA as readonly string[]).includes(value);
}

export function isEstadoSugerencia(value: unknown): value is EstadoSugerencia {
  return typeof value === "string" && (ESTADOS_SUGERENCIA as readonly string[]).includes(value);
}

// URL opcional: admite «bodega.com» y le pone https://. null = vacía; false = no válida.
export function normalizarUrl(value: unknown): string | null | false {
  const raw = oneLine(value);
  if (raw === "") return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (!url.hostname.includes(".")) return false;
    const out = url.toString();
    return out.length > SUGERENCIA_URL_MAX ? false : out;
  } catch {
    return false;
  }
}

/**
 * Valida el formulario. `entidad` dice qué ficha se corrige (solo en
 * correcciones): limita los campos posibles a los de un vino o una bodega.
 */
export function validateSugerencia(
  input: { tipo: unknown; campo?: unknown; nombre?: unknown; bodega_nombre?: unknown; url?: unknown; texto: unknown },
  entidad: "vino" | "bodega" | null,
):
  | { ok: true; data: SugerenciaInput }
  | { ok: false; errors: Partial<Record<SugerenciaCampoForm, SugerenciaErrorKey>> } {
  const errors: Partial<Record<SugerenciaCampoForm, SugerenciaErrorKey>> = {};
  if (!isTipoSugerencia(input.tipo)) return { ok: false, errors: { texto: "invalid" } };
  const tipo = input.tipo;

  let campo: CampoSugerencia | null = null;
  if (tipo === "correccion") {
    const permitidos: readonly string[] = entidad === "bodega" ? CAMPOS_BODEGA : CAMPOS_VINO;
    const c = clean(input.campo);
    if (!entidad) errors.texto = "invalid";
    if (c === "") errors.campo = "required";
    else if (!permitidos.includes(c)) errors.campo = "invalid";
    else campo = c as CampoSugerencia;
  }

  let nombre: string | null = null;
  let bodegaNombre: string | null = null;
  if (tipo !== "correccion") {
    const n = oneLine(input.nombre);
    if (n === "") errors.nombre = "required";
    else if (n.length > SUGERENCIA_NOMBRE_MAX) errors.nombre = "tooLong";
    else nombre = n;
    if (tipo === "vino_nuevo") {
      const b = oneLine(input.bodega_nombre);
      if (b === "") errors.bodega_nombre = "required";
      else if (b.length > SUGERENCIA_NOMBRE_MAX) errors.bodega_nombre = "tooLong";
      else bodegaNombre = b;
    }
  }

  const url = normalizarUrl(input.url);
  if (url === false) errors.url = "invalid";

  const texto = clean(input.texto);
  if (texto === "") errors.texto = errors.texto ?? "required";
  else if (texto.length > SUGERENCIA_TEXTO_MAX) errors.texto = "tooLong";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: { tipo, campo, nombre, bodega_nombre: bodegaNombre, url: url || null, texto },
  };
}

export function validateRespuesta(value: unknown): { ok: true; data: string | null } | { ok: false } {
  const r = clean(value);
  if (r.length > SUGERENCIA_RESPUESTA_MAX) return { ok: false };
  return { ok: true, data: r === "" ? null : r };
}
