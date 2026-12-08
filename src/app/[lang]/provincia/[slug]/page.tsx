import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { CountChips, mapHref, Stats } from "@/components/catalog/region-parts";
import { Container } from "@/components/layout/container";
import { Badge, EmptyState } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { getProvincia } from "@/lib/catalog/queries";

// Página de provincia (idea de mapa.wine): cifras, peso en el censo, D.O. y tipos de vino,
// y la lista entera de sus bodegas (como mucho unas pocas centenas). Lectura cacheada e
// ISR por slug, como las páginas de D.O.

export function generateStaticParams() {
  return [{ slug: "__placeholder__" }];
}

export const instant = false;

type Props = PageProps<"/[lang]/provincia/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [p, dict] = await Promise.all([getProvincia(slug), getDictionary()]);
  if (!p) return { title: dict.catalog.provinces.notFound.title };
  return {
    title: `${dict.catalog.provinces.wineriesHeading} · ${p.nombre}`,
    description: [p.nombre, p.comunidad, dict.catalog.regions.wineries(String(p.num_bodegas))].join(" · "),
  };
}

export default async function ProvincePage({ params }: Props) {
  const { slug } = await params;
  const p = await getProvincia(slug);
  if (!p) notFound();

  const lang = await getLocale();
  const dict = await getDictionary();
  const { catalog } = dict;
  const t = catalog.provinces;
  const n = (x: number) => formatNumber(lang, x);
  const pct = p.total_espana > 0
    ? formatNumber(lang, p.num_bodegas / p.total_espana, { style: "percent", maximumFractionDigits: 1 })
    : null;

  return (
    <Container className="flex flex-col gap-12 py-8 sm:py-12">
      <header className="flex flex-col gap-5">
        <NextLink
          href={localePath(lang, "/provincias")}
          className="self-start text-sm font-medium text-primary underline underline-offset-4"
        >
          {t.allProvinces}
        </NextLink>
        <div className="flex flex-col gap-3">
          {p.comunidad !== p.nombre && <Badge tone="primary" className="self-start">{p.comunidad}</Badge>}
          <h1 className="text-display font-semibold">{p.nombre}</h1>
          {pct && p.num_bodegas > 0 && <p className="text-lg text-muted">{t.shareOfSpain(pct)}</p>}
        </div>
        {p.num_con_ubicacion > 0 && (
          <NextLink
            href={mapHref(lang, { provincia: p.slug })}
            className="self-start font-medium text-primary underline underline-offset-4"
          >
            {dict.map.seeOnMap} ({t.withLocation(n(p.num_con_ubicacion))})
          </NextLink>
        )}
        <Stats
          items={[
            { label: t.wineriesHeading, value: n(p.num_bodegas) },
            { label: catalog.regions.winesHeading, value: n(p.num_vinos) },
          ]}
        />
      </header>

      {(p.denominaciones.length > 0 || p.tipos.length > 0) && (
        <section className="flex flex-col gap-6">
          <CountChips
            label={t.regionsHeading}
            items={p.denominaciones.map((d) => ({
              key: d.slug,
              href: localePath(lang, `/denominacion/${d.slug}`),
              text: d.nombre,
              count: n(d.num),
            }))}
          />
          {/* Los tipos llevan al mapa de la provincia filtrado por ese tipo. */}
          <CountChips
            label={catalog.regions.byType}
            items={p.tipos.map((x) => ({
              key: x.tipo,
              href: `${mapHref(lang, { provincia: p.slug })}&tipo=${x.tipo}`,
              text: catalog.wineTypes[x.tipo],
              count: n(x.num),
            }))}
          />
        </section>
      )}

      <section aria-labelledby="wineries-heading" className="flex flex-col gap-4">
        <h2 id="wineries-heading" className="text-2xl font-semibold">
          {t.wineriesHeading} <span className="font-normal text-muted">({n(p.num_bodegas)})</span>
        </h2>
        {p.bodegas.length > 0 ? (
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {p.bodegas.map((b) => (
              <li key={b.slug} className="flex flex-col border-b border-border py-3">
                <NextLink
                  href={localePath(lang, `/bodega/${b.slug}`)}
                  className="font-semibold underline decoration-1 underline-offset-4 hover:decoration-2"
                >
                  {b.nombre}
                </NextLink>
                <span className="text-sm text-muted">
                  {[b.municipio, b.denominacion, b.num_vinos > 0 ? t.winesCount(n(b.num_vinos)) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t.noWineries} />
        )}
      </section>
    </Container>
  );
}
