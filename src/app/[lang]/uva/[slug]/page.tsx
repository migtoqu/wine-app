import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { CountChips, searchHref, Stats } from "@/components/catalog/region-parts";
import { WineCard, wineCardLabels } from "@/components/catalog/wine-card";
import { Container } from "@/components/layout/container";
import { Badge, EmptyState, Link } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { formatList, formatNumber } from "@/i18n/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { getMuestraVinos, getVariedad } from "@/lib/catalog/queries";

// Página de variedad de uva (Fase 2): sinónimos, cifras, tipos de vino, D.O. donde
// más aparece y una muestra de vinos; la lista completa la da el buscador con ?uva=slug.

export function generateStaticParams() {
  return [{ slug: "__placeholder__" }];
}

export const instant = false;

type Props = PageProps<"/[lang]/uva/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [u, dict] = await Promise.all([getVariedad(slug), getDictionary()]);
  if (!u) return { title: dict.catalog.grapes.notFound.title };
  const t = dict.catalog.grapes;
  return {
    title: u.nombre,
    description: [u.color ? t.colors[u.color] : null, t.wines(String(u.num_vinos))].filter(Boolean).join(" · "),
  };
}

export default async function GrapePage({ params }: Props) {
  const { slug } = await params;
  const [u, vinos] = await Promise.all([getVariedad(slug), getMuestraVinos({ variedad: slug })]);
  if (!u) notFound();

  const lang = await getLocale();
  const dict = await getDictionary();
  const { catalog } = dict;
  const t = catalog.grapes;
  const n = (x: number) => formatNumber(lang, x);
  const labels = wineCardLabels(dict);

  return (
    <Container className="flex flex-col gap-12 py-8 sm:py-12">
      <header className="flex flex-col gap-5">
        <NextLink href={localePath(lang, "/uvas")} className="self-start text-sm font-medium text-primary underline underline-offset-4">
          {t.allGrapes}
        </NextLink>
        <div className="flex flex-col gap-3">
          {u.color && <Badge tone={u.color === "tinta" ? "primary" : "accent"} className="self-start">{t.colors[u.color]}</Badge>}
          <h1 className="text-display font-semibold">{u.nombre}</h1>
          {u.sinonimos.length > 0 && (
            <p className="text-lg text-muted">
              {t.synonyms}: {formatList(lang, u.sinonimos)}
            </p>
          )}
        </div>
        {u.num_vinos > 0 && (
          <Stats
            items={[
              { label: catalog.regions.winesHeading, value: n(u.num_vinos) },
              { label: catalog.regions.wineriesHeading, value: n(u.num_bodegas) },
            ]}
          />
        )}
      </header>

      {u.num_vinos > 0 ? (
        <>
          <section className="flex flex-col gap-6">
            <CountChips
              label={t.byType}
              items={u.tipos.map((x) => ({
                key: x.tipo,
                href: searchHref(lang, { variedad: u.slug, tipo: x.tipo }),
                text: catalog.wineTypes[x.tipo],
                count: n(x.num),
              }))}
            />
            <CountChips
              label={t.topRegions}
              items={u.denominaciones.map((d) => ({
                key: d.slug,
                href: localePath(lang, `/denominacion/${d.slug}`),
                text: `${catalog.appellationTypes[d.tipo]} ${d.nombre}`,
                count: n(d.num),
              }))}
            />
          </section>

          <section aria-labelledby="wines-heading" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="wines-heading" className="text-2xl font-semibold">{t.winesHeading}</h2>
              {vinos.total > vinos.items.length && (
                <Link href={searchHref(lang, { variedad: u.slug })}>{t.seeAllWines(n(vinos.total))}</Link>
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
        </>
      ) : (
        <EmptyState title={t.noWines} />
      )}
    </Container>
  );
}
