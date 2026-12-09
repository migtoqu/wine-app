"use server";

import { redirect } from "next/navigation";
import { adminAction, adminPath, confirmed, dbErrorKey } from "@/lib/admin/server";
import { isUuid, ROLES, text } from "@/lib/admin/validation";
import { CAVA_FOTOS_BUCKET } from "@/lib/personal/queries";

const PATH = "/usuarios";

// Cambio de rol. El trigger proteger_ultimo_admin impide dejar la app sin
// admins (también si es el propio admin quien se quita el rol).
export async function cambiarRol(form: FormData): Promise<void> {
  const { lang, supabase } = await adminAction(form, `/admin${PATH}`);
  const id = text(form, "id");
  const rol = ROLES.find((r) => r === text(form, "rol"));
  if (!isUuid(id) || !rol) redirect(adminPath(lang, PATH, { error: "invalidOption" }));

  const { data, error } = await supabase.from("perfiles").update({ rol }).eq("id", id).select("id");
  if (error) redirect(adminPath(lang, PATH, { error: dbErrorKey(error) }));
  if (data.length === 0) redirect(adminPath(lang, PATH, { error: "notFound" }));
  redirect(adminPath(lang, PATH, { ok: "rol" }));
}

// Revocar = borrar la cuenta de otro usuario y todo lo suyo (como «Borrar mi
// cuenta», pero hecho por un admin). La SQL rechaza la propia, la protegida y
// el último admin; aquí se comprueban antes para no borrar fotos en balde.
export async function revocarCuenta(form: FormData): Promise<void> {
  const { lang, user, supabase } = await adminAction(form, `/admin${PATH}`);
  const id = text(form, "id");
  if (!isUuid(id)) redirect(adminPath(lang, PATH, { error: "notFound" }));
  if (!confirmed(form)) redirect(adminPath(lang, PATH, { error: "confirmRequired" }));
  if (id === user.id) redirect(adminPath(lang, PATH, { error: "ownAccount" }));

  const { data: perfil, error: errorPerfil } = await supabase
    .from("perfiles")
    .select("rol, protegida")
    .eq("id", id)
    .maybeSingle();
  if (errorPerfil) redirect(adminPath(lang, PATH, { error: dbErrorKey(errorPerfil) }));
  if (!perfil) redirect(adminPath(lang, PATH, { error: "notFound" }));
  if (perfil.protegida) redirect(adminPath(lang, PATH, { error: "protectedAccount" }));

  // Fotos de Mi cava: Storage no se puede borrar desde SQL.
  const bucket = supabase.storage.from(CAVA_FOTOS_BUCKET);
  for (let vuelta = 0; vuelta < 20; vuelta++) {
    const { data: fotos, error } = await bucket.list(id, { limit: 1000 });
    if (error) redirect(adminPath(lang, PATH, { error: "generic" }));
    if (!fotos || fotos.length === 0) break;
    const { error: borrar } = await bucket.remove(fotos.map((f) => `${id}/${f.name}`));
    if (borrar) redirect(adminPath(lang, PATH, { error: "generic" }));
  }

  const { error } = await supabase.rpc("admin_revocar_cuenta", { p_id: id });
  if (error) {
    console.error(`admin_revocar_cuenta: ${error.message}`);
    redirect(adminPath(lang, PATH, { error: dbErrorKey(error) }));
  }
  redirect(adminPath(lang, PATH, { ok: "revocada" }));
}
