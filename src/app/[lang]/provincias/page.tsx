import type { Metadata } from "next";
import NextLink from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { getProvincias } from "@/lib/catalog/queries";
import type { ProvinciaResumen } from "@/lib/catalog/types";

// Censo de bodegas por provincia y comunidad (idea de mapa.wine): cuántas hay y qué
// porcentaje son de las españolas del catálogo. Cada bodega cuenta una vez.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.catalog.provinces.indexTitle, description: dict.catalog.provinces.indexMeta };
}

export default async function ProvincesPage() {
  const lang = await getLocale();
  const dict = await getDictionary();
  const t = dict.catalog.provinces;
  return (
    <Container className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t.indexTitle}</h1>
        <NextLink
          href={localePath(lang, "/denominaciones")}
          className="self-start font-medium text-primary underline underline-offset-4"
        >
          {t.byRegionLink}
        </NextLink>
      </header>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Census lang={lang} dict={dict} />
      </Suspense>
    </Container>
  );
}

type Fila = { clave: string; nombre: string; href?: string; num: number; vinos: number };

async function Census({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  // Ver mapa/page.tsx: la lectura no se prerenderiza en el build.
  await connection();
  const todas = await getProvincias();
  const t = dict.catalog.provinces;
  const n = (x: number) => formatNumber(lang, x);
  const total = todas.reduce((s, p) => s + p.num_bodegas, 0);
  const pct = (x: number) =>
    total > 0 ? formatNumber(lang, x / total, { style: "percent", maximumFractionDigits: 1 }) : "–";

  const conocidas = todas.filter((p): p is ProvinciaResumen & { slug: string; nombre: string } => p.slug != null);
  const sinProvincia = todas.find((p) => p.slug == null)?.num_bodegas ?? 0;
  const provincias: Fila[] = conocidas
    .filter((p) => p.num_bodegas > 0)
    .sort((a, b) => b.num_bodegas - a.num_bodegas || a.nombre.localeCompare(b.nombre, lang))
    .map((p) => ({
      clave: p.slug,
      nombre: p.nombre,
      href: localePath(lang, `/provincia/${p.slug}`),
      num: p.num_bodegas,
      vinos: p.num_vinos,
    }));
  const vacias = conocidas.filter((p) => p.num_bodegas === 0).sort((a, b) => a.nombre.localeCompare(b.nombre, lang));

  const porComunidad = new Map<string, Fila>();
  for (const p of conocidas) {
    const c = porComunidad.get(p.comunidad!) ?? { clave: p.comunidad!, nombre: p.comunidad!, num: 0, vinos: 0 };
    c.num += p.num_bodegas;
    c.vinos += p.num_vinos;
    porComunidad.set(c.clave, c);
  }
  const comunidades = [...porComunidad.values()]
    .filter((c) => c.num > 0)
    .sort((a, b) => b.num - a.num || a.nombre.localeCompare(b.nombre, lang));

  return (
    <div className="flex flex-col gap-10">
      <p className="max-w-prose text-muted">{t.indexIntro(n(total), n(provincias.length))}</p>
      <Tabla id="por-provincia" titulo={t.indexTitle} primera={t.province} filas={provincias} n={n} pct={pct} t={t} />
      {sinProvincia > 0 && <p className="-mt-6 text-sm text-muted">{t.unknown(n(sinProvincia))}</p>}
      {vacias.length > 0 && (
        <p className="-mt-6 text-sm text-muted">
          {t.empty}: {vacias.map((p) => p.nombre).join(", ")}.
        </p>
      )}
      <Tabla id="por-comunidad" titulo={t.byCommunity} primera={t.community} filas={comunidades} n={n} pct={pct} t={t} />
    </div>
  );
}

function Tabla({
  id,
  titulo,
  primera,
  filas,
  n,
  pct,
  t,
}: {
  id: string;
  titulo: string;
  primera: string;
  filas: Fila[];
  n: (x: number) => string;
  pct: (x: number) => string;
  t: Dictionary["catalog"]["provinces"];
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-xl font-semibold">{titulo}</h2>
      <div className="overflow-x-auto rounded-card border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-muted">
            <tr>
              <th scope="col" className="px-4 py-2 font-semibold">{primera}</th>
              <th scope="col" className="px-4 py-2 text-right font-semibold">{t.wineries}</th>
              <th scope="col" className="px-4 py-2 text-right font-semibold">{t.share}</th>
              <th scope="col" className="hidden px-4 py-2 text-right font-semibold sm:table-cell">{t.wines}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {filas.map((f) => (
              <tr key={f.clave}>
                <th scope="row" className="px-4 py-2 font-medium">
                  {f.href ? (
                    <NextLink href={f.href} className="underline decoration-1 underline-offset-4 hover:decoration-2">
                      {f.nombre}
                    </NextLink>
                  ) : (
                    f.nombre
                  )}
                </th>
                <td className="px-4 py-2 text-right tabular-nums">{n(f.num)}</td>
                <td className="px-4 py-2 text-right tabular-nums text-muted">{pct(f.num)}</td>
                <td className="hidden px-4 py-2 text-right tabular-nums text-muted sm:table-cell">{n(f.vinos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
