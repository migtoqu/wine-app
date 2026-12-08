import type { Metadata } from "next";
import NextLink from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { getDenominaciones } from "@/lib/catalog/queries";
import type { TipoDenominacion } from "@/lib/catalog/types";
import { cn } from "@/lib/cn";

// Índice de denominaciones agrupadas por tipo; las que aún no tienen bodegas, en gris.

const GRUPOS: TipoDenominacion[] = ["doca", "do", "do_pago", "vc", "igp"];

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.catalog.regions.indexTitle, description: dict.catalog.regions.indexMeta };
}

export default async function RegionsPage() {
  const lang = await getLocale();
  const dict = await getDictionary();
  const t = dict.catalog.regions;
  return (
    <Container className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t.indexTitle}</h1>
        <p className="max-w-prose text-muted">{t.indexIntro}</p>
        <NextLink
          href={localePath(lang, "/provincias")}
          className="self-start font-medium text-primary underline underline-offset-4"
        >
          {t.byProvince}
        </NextLink>
      </header>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <RegionList lang={lang} dict={dict} />
      </Suspense>
    </Container>
  );
}

async function RegionList({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  // Ver mapa/page.tsx: la lectura no se prerenderiza en el build.
  await connection();
  const todas = await getDenominaciones();
  const t = dict.catalog.regions;
  return (
    <div className="flex flex-col gap-10">
      {GRUPOS.map((tipo) => {
        // Con bodegas primero (por número de bodegas), luego el resto por nombre.
        const grupo = todas
          .filter((d) => d.tipo === tipo)
          .sort((a, b) => Number(b.num_bodegas > 0) - Number(a.num_bodegas > 0) || b.num_bodegas - a.num_bodegas);
        if (grupo.length === 0) return null;
        return (
          <section key={tipo} aria-labelledby={`g-${tipo}`} className="flex flex-col gap-3">
            <h2 id={`g-${tipo}`} className="text-xl font-semibold">
              {t.groups[tipo]} <span className="font-normal text-muted">({grupo.length})</span>
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {grupo.map((d) => {
                const vacia = d.num_bodegas === 0;
                return (
                  <li key={d.slug}>
                    <NextLink
                      href={localePath(lang, `/denominacion/${d.slug}`)}
                      className={cn(
                        "flex h-full flex-col gap-0.5 rounded-card border border-border bg-surface px-4 py-3 hover:border-border-strong hover:bg-surface-2",
                        vacia && "bg-transparent",
                      )}
                    >
                      <span className={cn("font-semibold", vacia && "text-muted")}>{d.nombre}</span>
                      <span className="text-sm text-muted">
                        {[
                          d.comunidad,
                          vacia
                            ? t.empty
                            : `${t.wineries(formatNumber(lang, d.num_bodegas))} · ${t.wines(formatNumber(lang, d.num_vinos))}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </NextLink>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
