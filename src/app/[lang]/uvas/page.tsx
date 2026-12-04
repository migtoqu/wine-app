import type { Metadata } from "next";
import NextLink from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { getVariedades } from "@/lib/catalog/queries";
import { cn } from "@/lib/cn";

// Índice de variedades de uva por color; las más usadas primero.

const GRUPOS = ["tinta", "blanca", "rosada", "otras"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.catalog.grapes.indexTitle, description: dict.catalog.grapes.indexMeta };
}

export default async function GrapesPage() {
  const lang = await getLocale();
  const dict = await getDictionary();
  const t = dict.catalog.grapes;
  return (
    <Container className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t.indexTitle}</h1>
        <p className="max-w-prose text-muted">{t.indexIntro}</p>
      </header>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <GrapeList lang={lang} dict={dict} />
      </Suspense>
    </Container>
  );
}

async function GrapeList({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  await connection();
  const todas = await getVariedades();
  const t = dict.catalog.grapes;
  return (
    <div className="flex flex-col gap-10">
      {GRUPOS.map((g) => {
        const grupo = todas
          .filter((u) => (u.color ?? "otras") === g)
          .sort((a, b) => b.num_vinos - a.num_vinos || a.nombre.localeCompare(b.nombre, lang));
        if (grupo.length === 0) return null;
        return (
          <section key={g} aria-labelledby={`g-${g}`} className="flex flex-col gap-3">
            <h2 id={`g-${g}`} className="text-xl font-semibold">
              {t.groups[g]} <span className="font-normal text-muted">({grupo.length})</span>
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {grupo.map((u) => {
                const vacia = u.num_vinos === 0;
                return (
                  <li key={u.slug}>
                    <NextLink
                      href={localePath(lang, `/uva/${u.slug}`)}
                      className={cn(
                        "flex h-full flex-col gap-0.5 rounded-card border border-border bg-surface px-4 py-3 hover:border-border-strong hover:bg-surface-2",
                        vacia && "bg-transparent",
                      )}
                    >
                      <span className={cn("font-semibold", vacia && "text-muted")}>{u.nombre}</span>
                      <span className="text-sm text-muted">
                        {[vacia ? null : t.wines(formatNumber(lang, u.num_vinos)), u.sinonimos.slice(0, 2).join(", ") || null]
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
