"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { defaultLocale, hasLocale, localePath, type Locale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/server";
import { isValidSlug } from "@/lib/catalog/filters";
import { createClient } from "@/lib/supabase/server";
import { validateSugerencia, type SugerenciaCampoForm, type SugerenciaErrorKey } from "./sugerencias";
import { isUuid } from "./validation";

// Server Actions de las sugerencias. La RLS es la barrera real: el usuario solo
// inserta las suyas (sin poder fijar el estado) y solo retira las pendientes.

function toLocale(value: unknown): Locale {
  return typeof value === "string" && hasLocale(value) ? value : defaultLocale;
}

export type SugerenciaFormState = {
  status: "idle" | "error";
  errors?: Partial<Record<SugerenciaCampoForm, SugerenciaErrorKey>>;
  message?: "generic" | "limit";
  // Lo escrito, para no perderlo al mostrar un error (React vacía el formulario).
  values?: Partial<Record<"campo" | "nombre" | "bodega_nombre" | "url" | "texto", string>>;
  seq?: number;
};

function valuesOf(form: FormData): SugerenciaFormState["values"] {
  const out: NonNullable<SugerenciaFormState["values"]> = {};
  for (const k of ["campo", "nombre", "bodega_nombre", "url", "texto"] as const) {
    const v = form.get(k);
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export async function crearSugerencia(_prev: SugerenciaFormState, form: FormData): Promise<SugerenciaFormState> {
  const lang = toLocale(form.get("lang"));
  await requireUser({ lang });
  const supabase = await createClient();

  // Ficha corregida: llega su slug y se busca aquí (no se fía del nombre del cliente).
  const vinoSlug = form.get("vino");
  const bodegaSlug = form.get("bodega");
  let entidad: { tipo: "vino" | "bodega"; id: string; nombre: string } | null = null;
  if (typeof vinoSlug === "string" && isValidSlug(vinoSlug)) {
    const { data } = await supabase.from("vinos").select("id, nombre").eq("slug", vinoSlug).maybeSingle();
    if (data) entidad = { tipo: "vino", ...data };
  } else if (typeof bodegaSlug === "string" && isValidSlug(bodegaSlug)) {
    const { data } = await supabase.from("bodegas").select("id, nombre").eq("slug", bodegaSlug).maybeSingle();
    if (data) entidad = { tipo: "bodega", ...data };
  }

  const parsed = validateSugerencia(
    {
      tipo: form.get("tipo"),
      campo: form.get("campo"),
      nombre: form.get("nombre"),
      bodega_nombre: form.get("bodega_nombre"),
      url: form.get("url"),
      texto: form.get("texto"),
    },
    entidad?.tipo ?? null,
  );
  const fail = (state: Pick<SugerenciaFormState, "errors" | "message">): SugerenciaFormState => ({
    status: "error",
    values: valuesOf(form),
    seq: Date.now(),
    ...state,
  });
  if (!parsed.ok) {
    return parsed.errors.texto === "invalid" && Object.keys(parsed.errors).length === 1
      ? fail({ message: "generic" })
      : fail({ errors: parsed.errors });
  }

  const fila = parsed.data.tipo === "correccion" && entidad
    ? {
        ...parsed.data,
        nombre: entidad.nombre,
        vino_id: entidad.tipo === "vino" ? entidad.id : null,
        bodega_id: entidad.tipo === "bodega" ? entidad.id : null,
      }
    : parsed.data;
  const { error } = await supabase.from("sugerencias").insert(fila);
  if (error) return fail({ message: error.code === "P0001" ? "limit" : "generic" });
  redirect(`${localePath(lang, "/yo/sugerencias")}?ok=enviada`);
}

// Retira (borra) una sugerencia propia que aún esté pendiente.
export async function retirarSugerencia(form: FormData) {
  const lang = toLocale(form.get("lang"));
  const user = await requireUser({ lang });
  const id = form.get("id");
  if (isUuid(id)) {
    const supabase = await createClient();
    await supabase.from("sugerencias").delete().eq("id", id).eq("usuario_id", user.id).eq("estado", "pendiente");
  }
  refresh();
}
