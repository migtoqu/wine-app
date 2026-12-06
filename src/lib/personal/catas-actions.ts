"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { defaultLocale, hasLocale, localePath, type Locale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { parseFoto } from "./cava";
import { validateCata, type CataErrors } from "./catas";
import { CAVA_FOTOS_BUCKET } from "./queries";
import { isUuid } from "./validation";

// Server Actions del diario de catas. La RLS es la barrera real (cada usuario
// solo toca sus catas); aquí se valida la entrada y se exige sesión.

function toLocale(value: unknown): Locale {
  return typeof value === "string" && hasLocale(value) ? value : defaultLocale;
}

export type CataFormState = {
  status: "idle" | "error";
  errors?: CataErrors;
  message?: "generic" | "photo";
};

// Crea (sin id) o edita (con id) una cata entera en una transacción
// (RPC guardar_cata) y lleva a su página. La foto, si la hay, se sube antes a
// Storage (en la carpeta del usuario del bucket de Mi cava); si la cata no se
// guarda, se borra.
export async function saveCata(_prev: CataFormState, form: FormData): Promise<CataFormState> {
  const lang = toLocale(form.get("lang"));
  const user = await requireUser({ lang });
  const parsed = validateCata(form);
  if (!parsed.ok) return { status: "error", errors: parsed.errors };
  const foto = parseFoto(form);
  if (!foto.ok) return { status: "error", message: "photo" };

  const rawId = form.get("id");
  const id = isUuid(rawId) ? rawId.toLowerCase() : null;
  const { fecha, titulo, lugar, notas, bodegas, vinos } = parsed.data;

  const supabase = await createClient();
  let previa: string | null = null;
  if (id) {
    const { data, error } = await supabase.from("catas").select("foto_path").eq("id", id).maybeSingle();
    if (error || !data) return { status: "error", message: "generic" };
    previa = data.foto_path;
  }
  const bucket = supabase.storage.from(CAVA_FOTOS_BUCKET);
  let subida: string | null = null;
  if (foto.file) {
    const ext = foto.file.type === "image/png" ? "png" : foto.file.type === "image/webp" ? "webp" : "jpg";
    subida = `${user.id}/cata-${crypto.randomUUID()}.${ext}`;
    const { error } = await bucket.upload(subida, foto.file, { contentType: foto.file.type, upsert: false });
    if (error) return { status: "error", message: "photo" };
  }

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
    if (subida) await bucket.remove([subida]);
    return { status: "error", message: "generic" };
  }

  const fotoPath = subida ?? (foto.quitar ? null : previa);
  if (fotoPath !== previa) {
    const { error: errorFoto } = await supabase.from("catas").update({ foto_path: fotoPath }).eq("id", data);
    if (errorFoto) {
      if (subida) await bucket.remove([subida]);
      return { status: "error", message: "photo" };
    }
    if (previa) await bucket.remove([previa]);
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
    const { data } = await supabase.from("catas").delete().eq("id", id).select("foto_path").maybeSingle();
    if (data?.foto_path) await supabase.storage.from(CAVA_FOTOS_BUCKET).remove([data.foto_path]);
  }
  refresh();
  redirect(localePath(lang, "/yo/catas"));
}
