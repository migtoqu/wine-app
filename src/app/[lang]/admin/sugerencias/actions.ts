"use server";

import { redirect } from "next/navigation";
import { adminAction, adminPath, dbErrorKey } from "@/lib/admin/server";
import { isUuid, text } from "@/lib/admin/validation";
import { isEstadoSugerencia, validateRespuesta } from "@/lib/personal/sugerencias";

const PATH = "/sugerencias";

// Acepta, rechaza o reabre una sugerencia, con respuesta opcional al usuario.
// No toca el catálogo: el admin hace el cambio en la ficha.
export async function moderarSugerencia(form: FormData): Promise<void> {
  const { lang, user, supabase } = await adminAction(form, `/admin${PATH}`);
  const id = text(form, "id");
  const estado = text(form, "estado");
  const volver = text(form, "volver");
  const back = (params: Record<string, string>) =>
    adminPath(lang, PATH, { ...(isEstadoSugerencia(volver) ? { estado: volver } : {}), ...params });
  if (!isUuid(id) || !isEstadoSugerencia(estado)) redirect(back({ error: "notFound" }));
  const respuesta = validateRespuesta(form.get("respuesta"));
  if (!respuesta.ok) redirect(back({ error: "tooLong" }));
  const revisada = estado === "pendiente";
  const { data, error } = await supabase
    .from("sugerencias")
    .update({
      estado,
      respuesta: respuesta.data,
      revisada_por: revisada ? null : user.id,
      revisada_en: revisada ? null : new Date().toISOString(),
    })
    .eq("id", id)
    .select("id");
  if (error) redirect(back({ error: dbErrorKey(error) }));
  if (data.length === 0) redirect(back({ error: "notFound" }));
  redirect(back({ ok: "guardada" }));
}

export async function borrarSugerencia(form: FormData): Promise<void> {
  const { lang, supabase } = await adminAction(form, `/admin${PATH}`);
  const id = text(form, "id");
  const volver = text(form, "volver");
  const back = (params: Record<string, string>) =>
    adminPath(lang, PATH, { ...(isEstadoSugerencia(volver) ? { estado: volver } : {}), ...params });
  if (!isUuid(id)) redirect(back({ error: "notFound" }));
  const { data, error } = await supabase.from("sugerencias").delete().eq("id", id).select("id");
  if (error) redirect(back({ error: dbErrorKey(error) }));
  if (data.length === 0) redirect(back({ error: "notFound" }));
  redirect(back({ ok: "borrada" }));
}
