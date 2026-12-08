"use server";

import { redirect } from "next/navigation";
import { adminAction, adminPath } from "@/lib/admin/server";
import { text } from "@/lib/admin/validation";

const PATH = "/errores";

// Marca como resuelto (borra) un error o todos. Si vuelve a ocurrir, reaparece.
// Cliente de sesión: la RLS solo deja borrar al admin.
export async function resolverError(form: FormData): Promise<void> {
  const { lang, supabase } = await adminAction(form, `/admin${PATH}`);
  const id = text(form, "id");
  const query = supabase.from("errores_web").delete();
  const { error } = id === "todos" ? await query.gte("id", 0) : /^\d+$/.test(id) ? await query.eq("id", Number(id)) : { error: true };
  if (error) redirect(adminPath(lang, PATH, { error: "generic" }));
  redirect(adminPath(lang, PATH, { ok: id === "todos" ? "todos" : "resuelto" }));
}
