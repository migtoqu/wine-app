import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { WineryMap } from "@/components/map/winery-map";
import { EmptyState, Skeleton } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { getDenominaciones, getMapaBodegas, getProvincias } from "@/lib/catalog/queries";
import { leerFiltros } from "@/lib/map/filtros";
import { getUbicacionReferencia } from "@/lib/personal/queries";

// Mapa de bodegas (Fase 2): MapLibre + teselas OSM con clustering y «cerca de mí».
// Los puntos salen de la RPC mapa_bodegas (lectura cacheada del catálogo); las ubicaciones
// aproximadas (centro del municipio, de Nominatim) se pintan distintas y se avisan.
// Filtros (idea de mapa.wine) en la URL: ?do=rioja&provincia=la-rioja&tipo=tinto&precio=20&enoturismo=1.

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.map.metaTitle };
}

export default async function MapPage({ searchParams }: PageProps<"/[lang]/mapa">) {
  const lang = await getLocale();
  const dict = await getDictionary();
  return (
    <Container className="flex flex-col gap-6 py-8 sm:py-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">{dict.map.title}</h1>
      <Suspense fallback={<Skeleton className="h-[65vh] min-h-[22rem] w-full rounded-card" />}>
        <MapData lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function MapData({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Sin entradas por petición, Next prerenderizaría la lectura en el build (donde no hay
  // Supabase). connection() la deja para la petición; sigue cacheada con 'use cache'.
  await connection();
  const [bodegas, referencia, denominaciones, provincias, params] = await Promise.all([
    getMapaBodegas(),
    getUbicacionReferencia(),
    getDenominaciones(),
    getProvincias(),
    searchParams,
  ]);
  const { intro, ...labels } = dict.map;
  if (bodegas.length === 0) return <EmptyState title={dict.map.empty} />;
  return (
    <>
      <p className="text-muted">{intro(formatNumber(lang, bodegas.length))}</p>
      <WineryMap
        lang={lang}
        bodegas={bodegas}
        labels={labels}
        referencia={referencia}
        filtrosIniciales={leerFiltros(params)}
        opciones={{
          denominaciones: denominaciones
            .map((d) => ({ slug: d.slug, nombre: d.nombre }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, lang)),
          provincias: provincias
            .filter((p) => p.slug && p.nombre)
            .map((p) => ({ slug: p.slug!, nombre: p.nombre! }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, lang)),
          tipos: dict.catalog.wineTypes,
        }}
      />
    </>
  );
}
