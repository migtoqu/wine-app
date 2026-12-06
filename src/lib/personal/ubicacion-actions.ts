"use server";

import { refresh } from "next/cache";
import { defaultLocale, hasLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/lib/auth/server";
import { puntoValido, redondearPunto } from "@/lib/map/geo";
import { createClient } from "@/lib/supabase/server";

// Ubicación de referencia del usuario: solo se guarda si la pide, redondeada a ≈1 km.

function toLocale(value: unknown): Locale {
  return typeof value === "string" && hasLocale(value) ? value : defaultLocale;
}

export async function guardarUbicacion(input: {
  lang: string;
  lat: number;
  lng: number;
  nombre: string | null;
}): Promise<{ ok: boolean }> {
  const user = await requireUser({ lang: toLocale(input.lang) });
  if (!puntoValido(input)) return { ok: false };
  const { lat, lng } = redondearPunto(input);
  const nombre = typeof input.nombre === "string" ? input.nombre.trim().slice(0, 120) || null : null;
  const supabase = await createClient();
  const { error } = await supabase
    .from("perfiles")
    .update({ ubicacion_lat: lat, ubicacion_lng: lng, ubicacion_nombre: nombre })
    .eq("id", user.id);
  return { ok: !error };
}

export async function borrarUbicacion(form: FormData) {
  const user = await requireUser({ lang: toLocale(form.get("lang")) });
  const supabase = await createClient();
  await supabase
    .from("perfiles")
    .update({ ubicacion_lat: null, ubicacion_lng: null, ubicacion_nombre: null })
    .eq("id", user.id);
  refresh();
}
