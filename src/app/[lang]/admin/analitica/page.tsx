import type { Metadata } from "next";
import NextLink from "next/link";
import { connection } from "next/server";
import { AdminHeader } from "@/components/admin/parts";
import { PanelAnalitica } from "@/components/admin/analitica";
import { getDictionary, getLocale } from "@/i18n/server";
import { adminPath } from "@/lib/admin/paths";
import { normalizarResumen, rangoDias } from "@/lib/analitica/metricas";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { admin } = await getDictionary();
  return { title: admin.analitica.title, robots: { index: false } };
}

export default async function AnaliticaPage({ searchParams }: PageProps<"/[lang]/admin/analitica">) {
  await connection(); // el panel usa la fecha de hoy: siempre en la petición, nunca prerenderizado
  const lang = await getLocale();
  const { admin } = await getDictionary();
  const t = admin.analitica;
  const sp = (await searchParams) as Record<string, string | undefined>;
  const dias = rangoDias(sp.dias);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("analitica_resumen", { p_dias: dias });
  // 42501: sin rol de admin (p. ej. en el prerender sin sesión): se muestra vacío, como haría RLS.
  if (error && error.code !== "42501") throw new Error(error.message);

  return (
    <>
      <AdminHeader title={t.title}>
        <p className="max-w-prose text-muted">{t.intro}</p>
      </AdminHeader>
      <nav aria-label={t.range} className="flex items-center gap-2 text-sm">
        <span className="text-muted">{t.range}:</span>
        {([30, 90] as const).map((d) => (
          <NextLink
            key={d}
            href={adminPath(lang, "/analitica", { dias: String(d) })}
            aria-current={d === dias ? "true" : undefined}
            className={cn(
              "inline-flex h-9 items-center border px-3",
              d === dias ? "border-cta bg-cta text-cta-fg" : "border-border-strong hover:bg-surface-2",
            )}
          >
            {t.days(d)}
          </NextLink>
        ))}
      </nav>
      <PanelAnalitica lang={lang} labels={t} resumen={normalizarResumen(data)} dias={dias} />
    </>
  );
}
