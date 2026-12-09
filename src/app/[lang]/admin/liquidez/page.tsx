import type { Metadata } from "next";
import { connection } from "next/server";
import { AdminHeader } from "@/components/admin/parts";
import { PanelLiquidez } from "@/components/admin/liquidez";
import { getDictionary, getLocale } from "@/i18n/server";
import { normalizarLiquidez } from "@/lib/analitica/liquidez";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { admin } = await getDictionary();
  return { title: admin.liquidez.title, robots: { index: false } };
}

export default async function LiquidezPage() {
  await connection(); // cifras en vivo: siempre en la petición
  const lang = await getLocale();
  const { admin } = await getDictionary();
  const t = admin.liquidez;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("liquidez_precios");
  // 42501: sin rol de admin (p. ej. en el prerender sin sesión): se muestra vacío.
  if (error && error.code !== "42501") throw new Error(error.message);

  return (
    <>
      <AdminHeader title={t.title}>
        <p className="max-w-prose text-muted">{t.intro}</p>
      </AdminHeader>
      <PanelLiquidez lang={lang} labels={t} resumen={normalizarLiquidez(data)} />
    </>
  );
}
