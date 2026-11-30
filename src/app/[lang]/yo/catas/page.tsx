import type { Metadata } from "next";
import NextLink from "next/link";
import { Suspense } from "react";
import { RatingStars } from "@/components/personal/rating-stars";
import { Container } from "@/components/layout/container";
import { buttonStyles, EmptyState, Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { formatDate, formatNumber } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { groupByMonth, mediaValoracion } from "@/lib/personal/catas";
import { getCatas, type CataResumen } from "@/lib/personal/queries";

// Diario de catas: las catas del usuario por meses, de la más reciente a la
// más antigua, como un calendario. Cabecera estática; la lista depende de la
// sesión y va en <Suspense>.
export async function generateMetadata(): Promise<Metadata> {
  const { catas } = await getDictionary();
  return { title: catas.title };
}

export default async function CatasPage() {
  const lang = await getLocale();
  const { catas } = await getDictionary();

  return (
    <Container className="flex flex-col gap-8 py-12">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">{catas.title}</h1>
          <NextLink href={localePath(lang, "/yo/catas/nueva")} className={buttonStyles({ size: "sm" })}>
            {catas.add}
          </NextLink>
        </div>
        <p className="max-w-prose text-muted">{catas.intro}</p>
      </header>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <CatasList />
      </Suspense>
    </Container>
  );
}

async function CatasList() {
  const lang = await getLocale();
  await requireUser({ next: localePath(lang, "/yo/catas") });
  const [dict, lista] = await Promise.all([getDictionary(), getCatas()]);
  const { catas } = dict;

  if (lista.length === 0) {
    return (
      <EmptyState
        title={catas.empty}
        description={catas.emptyHint}
        action={
          <NextLink href={localePath(lang, "/yo/catas/nueva")} className={buttonStyles({ variant: "secondary" })}>
            {catas.add}
          </NextLink>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <p className="text-lg font-semibold">{catas.count(lista.length)}</p>
      {groupByMonth(lista).map(({ mes, catas: delMes }) => (
        <section key={mes} aria-labelledby={`mes-${mes}`} className="flex flex-col gap-3">
          <h2 id={`mes-${mes}`} className="text-xl font-semibold first-letter:uppercase">
            {formatDate(lang, `${mes}-15`, { month: "long", year: "numeric" })}
          </h2>
          <ol className="flex flex-col gap-3">
            {delMes.map((cata) => (
              <CataItem key={cata.id} lang={lang} dict={dict} cata={cata} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function CataItem({ lang, dict, cata }: { lang: Locale; dict: Dictionary; cata: CataResumen }) {
  const { catas } = dict;
  const media = mediaValoracion(cata.vinos);
  const titulo = cata.titulo ?? cata.lugar ?? catas.untitled;
  const subtitulo = [cata.titulo ? cata.lugar : null, cata.bodegas.map((b) => b.nombre).join(", ") || null]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <NextLink
        href={localePath(lang, `/yo/catas/${cata.id}`)}
        className="flex gap-4 rounded-card border border-border bg-surface p-4 hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Hoja de calendario con el día. */}
        <time
          dateTime={cata.fecha}
          className="flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-control border border-border text-center"
        >
          <span className="w-full bg-primary py-0.5 text-xs font-semibold uppercase text-primary-fg">
            {formatDate(lang, cata.fecha, { weekday: "short" })}
          </span>
          <span className="py-1 text-2xl font-semibold leading-tight">
            {formatDate(lang, cata.fecha, { day: "numeric" })}
          </span>
        </time>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="font-semibold">{titulo}</h3>
          {subtitulo && <p className="text-sm text-muted">{subtitulo}</p>}
          {cata.vinos.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
              <span>{catas.wineCount(cata.vinos.length)}</span>
              {media !== null && (
                <RatingStars
                  value={Math.round(media)}
                  label={catas.average(formatNumber(lang, media, { maximumFractionDigits: 1 }))}
                />
              )}
            </p>
          )}
        </div>
      </NextLink>
    </li>
  );
}
