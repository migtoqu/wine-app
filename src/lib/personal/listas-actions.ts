"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { defaultLocale, hasLocale, localePath, type Locale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { LISTA_MAX_VINOS, moverEnLista, validateLista, type ListaErrorKey } from "./listas";
import { isUuid } from "./validation";

// Server Actions de las listas. La RLS es la barrera real (cada usuario solo
// toca sus listas y los vinos de ellas); aquí se valida y se exige sesión.

function toLocale(value: unknown): Locale {
  return typeof value === "string" && hasLocale(value) ? value : defaultLocale;
}

export type ListaFormState = {
  status: "idle" | "saved" | "error";
  errors?: Partial<Record<"nombre" | "descripcion", ListaErrorKey>>;
  message?: "generic";
};

// Crea una lista (desde /yo/listas) y lleva a ella.
export async function createLista(_prev: ListaFormState, form: FormData): Promise<ListaFormState> {
  const lang = toLocale(form.get("lang"));
  const user = await requireUser({ lang });
  const parsed = validateLista(form.get("nombre"), form.get("descripcion"));
  if (!parsed.ok) return { status: "error", errors: parsed.errors };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listas")
    .insert({ usuario_id: user.id, ...parsed.data })
    .select("id")
    .single();
  if (error) return { status: "error", message: "generic" };
  redirect(localePath(lang, `/yo/listas/${data.id}`));
}

// Renombra o cambia la descripción.
export async function updateLista(_prev: ListaFormState, form: FormData): Promise<ListaFormState> {
  const lang = toLocale(form.get("lang"));
  await requireUser({ lang });
  const id = form.get("id");
  if (!isUuid(id)) return { status: "error", message: "generic" };
  const parsed = validateLista(form.get("nombre"), form.get("descripcion"));
  if (!parsed.ok) return { status: "error", errors: parsed.errors };
  const supabase = await createClient();
  const { error } = await supabase.from("listas").update(parsed.data).eq("id", id);
  if (error) return { status: "error", message: "generic" };
  refresh();
  return { status: "saved" };
}

export async function deleteLista(form: FormData) {
  const lang = toLocale(form.get("lang"));
  await requireUser({ lang });
  const id = form.get("id");
  if (isUuid(id)) {
    const supabase = await createClient();
    await supabase.from("listas").delete().eq("id", id);
  }
  redirect(localePath(lang, "/yo/listas"));
}

// Comparte (token nuevo) o deja de compartir (token a null).
export async function shareLista(input: { lang: string; id: string; compartir: boolean }): Promise<{ ok: boolean }> {
  if (!isUuid(input.id) || typeof input.compartir !== "boolean") return { ok: false };
  await requireUser({ lang: toLocale(input.lang) });
  const supabase = await createClient();
  const { error } = await supabase.rpc("compartir_lista", { p_lista: input.id, p_compartir: input.compartir });
  if (error) return { ok: false };
  refresh();
  return { ok: true };
}

// Pone o quita un vino de una lista (idempotente). Al añadir, va al final.
export async function setVinoEnLista(input: {
  lang: string;
  listaId: string;
  vinoId: string;
  enLista: boolean;
}): Promise<{ ok: boolean }> {
  if (!isUuid(input.listaId) || !isUuid(input.vinoId) || typeof input.enLista !== "boolean") return { ok: false };
  await requireUser({ lang: toLocale(input.lang) });
  const supabase = await createClient();
  if (input.enLista) {
    const { data: ultimos, count } = await supabase
      .from("lista_vinos")
      .select("orden", { count: "exact" })
      .eq("lista_id", input.listaId)
      .order("orden", { ascending: false })
      .limit(1);
    if ((count ?? 0) >= LISTA_MAX_VINOS) return { ok: false };
    const { error } = await supabase
      .from("lista_vinos")
      .upsert(
        { lista_id: input.listaId, vino_id: input.vinoId, orden: (ultimos?.[0]?.orden ?? -1) + 1 },
        { onConflict: "lista_id,vino_id", ignoreDuplicates: true },
      );
    if (error) return { ok: false };
  } else {
    const { error } = await supabase
      .from("lista_vinos")
      .delete()
      .eq("lista_id", input.listaId)
      .eq("vino_id", input.vinoId);
    if (error) return { ok: false };
  }
  refresh();
  return { ok: true };
}

// Crea una lista con un vino dentro (desde «Añadir a lista» en la ficha).
export async function createListaConVino(input: {
  lang: string;
  nombre: string;
  vinoId: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: ListaErrorKey | "generic" }> {
  if (!isUuid(input.vinoId)) return { ok: false, error: "generic" };
  const user = await requireUser({ lang: toLocale(input.lang) });
  const parsed = validateLista(input.nombre, null);
  if (!parsed.ok) return { ok: false, error: parsed.errors.nombre ?? "generic" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listas")
    .insert({ usuario_id: user.id, ...parsed.data })
    .select("id")
    .single();
  if (error) return { ok: false, error: "generic" };
  const add = await supabase.from("lista_vinos").insert({ lista_id: data.id, vino_id: input.vinoId, orden: 0 });
  if (add.error) return { ok: false, error: "generic" };
  refresh();
  return { ok: true, id: data.id };
}

// Sube o baja un vino una posición: reescribe el orden de toda la lista (0, 1, 2…).
export async function moveVinoEnLista(form: FormData) {
  const lang = toLocale(form.get("lang"));
  await requireUser({ lang });
  const listaId = form.get("lista");
  const vinoId = form.get("vino");
  const delta = form.get("delta") === "-1" ? -1 : 1;
  if (!isUuid(listaId) || !isUuid(vinoId)) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("lista_vinos")
    .select("vino_id, orden, created_at")
    .eq("lista_id", listaId)
    .order("orden")
    .order("created_at");
  if (!data) return;
  const nuevo = moverEnLista(
    data.map((r) => r.vino_id),
    vinoId,
    delta,
  );
  if (!nuevo) return;
  await Promise.all(
    nuevo.flatMap((id, orden) =>
      data.find((r) => r.vino_id === id)?.orden === orden
        ? []
        : [supabase.from("lista_vinos").update({ orden }).eq("lista_id", listaId).eq("vino_id", id)],
    ),
  );
  refresh();
}

export async function removeVinoDeLista(form: FormData) {
  const lang = toLocale(form.get("lang"));
  await requireUser({ lang });
  const listaId = form.get("lista");
  const vinoId = form.get("vino");
  if (!isUuid(listaId) || !isUuid(vinoId)) return;
  const supabase = await createClient();
  await supabase.from("lista_vinos").delete().eq("lista_id", listaId).eq("vino_id", vinoId);
  refresh();
}
