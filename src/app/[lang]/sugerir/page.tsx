import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { SugerenciaForm } from "@/components/personal/sugerencia-form";
import { sugerenciaFormLabels } from "@/components/personal/sugerencia-labels";
import { Link, Skeleton } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { isValidSlug } from "@/lib/catalog/filters";
import { CAMPOS_BODEGA, CAMPOS_VINO } from "@/lib/personal/sugerencias";
import { createClient } from "@/lib/supabase/server";

// Sugerir una corrección de una ficha (?vino=slug o ?bodega=slug) o un vino o
// una bodega que faltan (?tipo=vino_nuevo|bodega_nueva). Exige sesión.
export async function generateMetadata(): Promise<Metadata> {
  const { sugerencias } = await getDictionary();
  return { title: sugerencias.pageTitle, robots: { index: false } };
}

export default function SugerirPage({ searchParams }: PageProps<"/[lang]/sugerir">) {
  return (
    <Container className="flex flex-col gap-6 py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full max-w-xl" />}>
        <Sugerir searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

function param(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? value : null;
}

async function Sugerir({ searchParams }: Pick<PageProps<"/[lang]/sugerir">, "searchParams">) {
  const [lang, dict, params] = await Promise.all([getLocale(), getDictionary(), searchParams]);
  const t = dict.sugerencias;
  const vino = param(params.vino);
  const bodega = param(params.bodega);
  const tipoParam = param(params.tipo);
  const query = new URLSearchParams(
    vino ? { vino } : bodega ? { bodega } : tipoParam ? { tipo: tipoParam } : {},
  ).toString();
  await requireUser({ lang, next: `${localePath(lang, "/sugerir")}${query ? `?${query}` : ""}` });

  let entidad: { tipo: "vino" | "bodega"; slug: string; nombre: string } | null = null;
  if (vino || bodega) {
    const slug = (vino ?? bodega)!;
    if (!isValidSlug(slug)) notFound();
    const supabase = await createClient();
    const { data } = vino
      ? await supabase.from("vinos").select("slug, nombre").eq("slug", slug).maybeSingle()
      : await supabase.from("bodegas").select("slug, nombre").eq("slug", slug).maybeSingle();
    if (!data) notFound();
    entidad = { tipo: vino ? "vino" : "bodega", ...data };
  }
  const tipo = entidad ? "correccion" : tipoParam === "bodega_nueva" ? "bodega_nueva" : "vino_nuevo";
  const fichaHref = entidad ? localePath(lang, `/${entidad.tipo}/${entidad.slug}`) : null;

  return (
    <>
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t.suggestTitle[tipo]}</h1>
        <p className="max-w-prose text-muted">
          {entidad ? t.suggestIntro.correccion(entidad.nombre) : t.suggestIntro[tipo as "vino_nuevo" | "bodega_nueva"]}
        </p>
        {fichaHref && entidad && (
          <p>
            <Link href={fichaHref}>{entidad.nombre}</Link>
          </p>
        )}
      </header>
      <SugerenciaForm
        lang={lang}
        tipo={tipo}
        entidad={entidad ? { tipo: entidad.tipo, slug: entidad.slug } : undefined}
        campos={entidad ? (entidad.tipo === "vino" ? CAMPOS_VINO : CAMPOS_BODEGA) : undefined}
        labels={sugerenciaFormLabels(dict)}
      />
    </>
  );
}
