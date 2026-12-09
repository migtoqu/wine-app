"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { defaultLocale, hasLocale, localePath, type Locale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { confirmaBorrado } from "./cuenta";
import { CAVA_FOTOS_BUCKET } from "./queries";

export type BorrarCuentaState = { status: "idle" | "error"; error?: "confirm" | "lastAdmin" | "protegida" | "generic" };

function toLocale(value: unknown): Locale {
  return typeof value === "string" && hasLocale(value) ? value : defaultLocale;
}

// RGPD: borra la cuenta del usuario y todo lo suyo. Primero las fotos de Mi cava
// (Storage no se puede borrar desde SQL), luego la cuenta con borrar_mi_cuenta()
// (en cascada, el resto) y, por último, la sesión.
export async function borrarMiCuenta(_prev: BorrarCuentaState, form: FormData): Promise<BorrarCuentaState> {
  const lang = toLocale(form.get("lang"));
  if (!confirmaBorrado(form.get("confirmacion"))) return { status: "error", error: "confirm" };
  const user = await requireUser({ lang });
  const supabase = await createClient();

  // Antes que nada, que no sea el último admin (si no, se borrarían las fotos y fallaría después).
  const { data: perfil } = await supabase.from("perfiles").select("rol, protegida").eq("id", user.id).maybeSingle();
  if (perfil?.protegida) return { status: "error", error: "protegida" };
  if (perfil?.rol === "admin") {
    const { count } = await supabase.from("perfiles").select("id", { count: "exact", head: true }).eq("rol", "admin");
    // Los admins ven todos los perfiles; si la RLS no los dejara ver, la SQL lo vuelve a comprobar.
    if ((count ?? 0) <= 1) return { status: "error", error: "lastAdmin" };
  }

  const bucket = supabase.storage.from(CAVA_FOTOS_BUCKET);
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const { data: fotos, error } = await bucket.list(user.id, { limit: 1000 });
    if (error) return { status: "error", error: "generic" };
    if (!fotos || fotos.length === 0) break;
    const { error: borrar } = await bucket.remove(fotos.map((f) => `${user.id}/${f.name}`));
    if (borrar) return { status: "error", error: "generic" };
  }

  const { error } = await supabase.rpc("borrar_mi_cuenta");
  if (error) {
    console.error(`borrar_mi_cuenta: ${error.message}`);
    return { status: "error", error: error.message.startsWith("ultimo_admin") ? "lastAdmin" : "generic" };
  }

  // La cuenta ya no existe: el signOut contra Auth puede fallar, pero borra las cookies igual.
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  refresh();
  redirect(localePath(lang));
}
