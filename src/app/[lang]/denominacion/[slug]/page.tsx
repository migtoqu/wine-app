import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { ExternalIcon } from "@/components/catalog/icons";
import { CountChips, mapHref, searchHref, Stats } from "@/components/catalog/region-parts";
import { WineCard, wineCardLabels } from "@/components/catalog/wine-card";
import { WineryCard } from "@/components/catalog/winery-card";
import { Container } from "@/components/layout/container";
import { Badge, EmptyState, Link } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { displayHost } from "@/lib/catalog/format";
import { getDenominacion, getMuestraBodegas, getMuestraVinos } from "@/lib/catalog/queries";

// Página de D.O. (Fase 2): cifras, vinos por tipo, uvas más usadas y una muestra
// de bodegas y vinos; la lista completa la da el buscador con ?do=slug.
// Lectura cacheada e ISR por slug, como las fichas (ver vino/[slug]/page.tsx).

export function generateStaticParams() {
  return [{ slug: "__placeholder__" }];
}

export const instant = false;

type Props = PageProps<"/[lang]/denominacion/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [d, dict] = await Promise.all([getDenominacion(slug), getDictionary()]);
  if (!d) return { title: dict.catalog.regions.notFound.title };
  const label = `${dict.catalog.appellationTypes[d.tipo]} ${d.nombre}`;
  return {
    title: label,
    description: [label, d.comunidad, dict.catalog.regions.wineries(String(d.num_bodegas))]
      .filter(Boolean)
      .join(" · "),
  };
}

export default async function RegionPage({ params }: Props) {
  const { slug } = await params;
  const [d, vinos, bodegas] = await Promise.all([
    getDenominacion(slug),
    getMuestraVinos({ denominacion: slug }),
    getMuestraBodegas(slug),
  ]);
  if (!d) notFound();

  const lang = await getLocale();
  const dict = await getDictionary();
  const { catalog } = dict;
  const t = catalog.regions;
  const n = (x: number) => formatNumber(lang, x);
  const stats = [
    { label: t.wineriesHeading, value: n(d.num_bodegas) },
    { label: t.winesHeading, value: n(d.num_vinos) },
    ...(d.num_premiados > 0 ? [{ label: t.awardedHeading, value: n(d.num_premiados) }] : []),
  ];
  const labels = wineCardLabels(dict);

  return (
    <Container className="flex flex-col gap-12 py-8 sm:py-12">
      <header className="flex flex-col gap-5">
        <NextLink href={localePath(lang, "/denominaciones")} className="self-start text-sm font-medium text-primary underline underline-offset-4">
          {t.allRegions}
        </NextLink>
        <div className="flex flex-col gap-3">
          <Badge tone="primary" className="self-start">{catalog.appellationTypes[d.tipo]}</Badge>
          <h1 className="text-display font-semibold">{d.nombre}</h1>
          {d.comunidad && <p className="text-lg text-muted">{d.comunidad}</p>}
        </div>
        {d.descripcion && <p className="max-w-prose text-pretty">{d.descripcion}</p>}
        {d.num_bodegas > 0 && (
          <NextLink
            href={mapHref(lang, { denominacion: d.slug })}
            className="self-start font-medium text-primary underline underline-offset-4"
          >
            {dict.map.seeOnMap}
          </NextLink>
        )}
        {d.web && (
          <a href={d.web} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 self-start font-medium text-primary underline underline-offset-4">
            {t.officialSite}: {displayHost(d.web)}
            <ExternalIcon className="size-4" />
          </a>
        )}
        <Stats items={stats} />
      </header>

      {(d.tipos.length > 0 || d.variedades.length > 0) && (
        <section className="flex flex-col gap-6">
          <CountChips
            label={t.byType}
            items={d.tipos.map((x) => ({
              key: x.tipo,
              href: searchHref(lang, { denominacion: d.slug, tipo: x.tipo }),
              text: catalog.wineTypes[x.tipo],
              count: n(x.num),
            }))}
          />
          {d.variedades.length > 0 && (
            <div className="flex flex-col gap-1">
              <CountChips
                label={t.topGrapes}
                items={d.variedades.map((u) => ({
                  key: u.slug,
                  href: localePath(lang, `/uva/${u.slug}`),
                  text: u.nombre,
                  count: n(u.num),
                }))}
              />
              <p className="text-xs text-muted">{t.topGrapesNote}</p>
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="wineries-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="wineries-heading" className="text-2xl font-semibold">{t.wineriesHeading}</h2>
          {d.num_bodegas > bodegas.length && (
            <Link href={searchHref(lang, { denominacion: d.slug, bodegas: true })}>
              {t.seeAllWineries(n(d.num_bodegas))}
            </Link>
          )}
        </div>
        {bodegas.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {bodegas.map((b) => (
              <li key={b.id}>
                <WineryCard
                  lang={lang}
                  winery={b}
                  labels={{ placeholderAlt: catalog.winery.placeholderAlt, wines: dict.search.winesShort }}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t.noWineries} />
        )}
      </section>

      {vinos.items.length > 0 && (
        <section aria-labelledby="wines-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="wines-heading" className="text-2xl font-semibold">{t.winesHeading}</h2>
            {vinos.total > vinos.items.length && (
              <Link href={searchHref(lang, { denominacion: d.slug })}>{t.seeAllWines(n(vinos.total))}</Link>
            )}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {vinos.items.map((w) => (
              <li key={w.id} className="flex">
                <WineCard lang={lang} wine={w} labels={labels} className="w-full" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Container>
  );
}
