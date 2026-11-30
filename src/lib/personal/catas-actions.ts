"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { defaultLocale, hasLocale, localePath, type Locale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { validateCata, type CataErrors } from "./catas";
import { isUuid } from "./validation";

// Server Actions del diario de catas. La RLS es la barrera real (cada usuario
// solo toca sus catas); aquí se valida la entrada y se exige sesión.

function toLocale(value: unknown): Locale {
  return typeof value === "string" && hasLocale(value) ? value : defaultLocale;
}

export type CataFormState = {
  status: "idle" | "error";
  errors?: CataErrors;
  message?: "generic";
};

// Crea (sin id) o edita (con id) una cata entera en una transacción
// (RPC guardar_cata) y lleva a su página.
export async function saveCata(_prev: CataFormState, form: FormData): Promise<CataFormState> {
  const lang = toLocale(form.get("lang"));
  await requireUser({ lang });
  const parsed = validateCata(form);
  if (!parsed.ok) return { status: "error", errors: parsed.errors };

  const rawId = form.get("id");
  const id = isUuid(rawId) ? rawId.toLowerCase() : null;
  const { fecha, titulo, lugar, notas, bodegas, vinos } = parsed.data;

  const supabase = await createClient();
  // Los tipos generados no marcan los parámetros como opcionales; la función
  // admite null en todos salvo la fecha.
  const nulo = null as unknown as string;
  const { data, error } = await supabase.rpc("guardar_cata", {
    p_id: id ?? nulo,
    p_fecha: fecha,
    p_titulo: titulo ?? nulo,
    p_lugar: lugar ?? nulo,
    p_notas: notas ?? nulo,
    p_bodegas: bodegas,
    p_vinos: vinos,
  });
  if (error || !data) {
    console.error(`guardar_cata: ${error?.message}`);
    return { status: "error", message: "generic" };
  }

  refresh();
  redirect(localePath(lang, `/yo/catas/${data}`));
}

export async function deleteCata(form: FormData) {
  const lang = toLocale(form.get("lang"));
  const id = form.get("id");
  await requireUser({ lang });
  if (isUuid(id)) {
    const supabase = await createClient();
    await supabase.from("catas").delete().eq("id", id);
  }
  refresh();
  redirect(localePath(lang, "/yo/catas"));
}
