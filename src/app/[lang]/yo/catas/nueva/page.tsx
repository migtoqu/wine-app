import type { Metadata } from "next";
import { Suspense } from "react";
import { FormFallback } from "@/components/auth/auth-shell";
import { Container } from "@/components/layout/container";
import { CataForm, type CataFormValues } from "@/components/personal/cata-form";
import { Card, CardBody } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { getBodega, getVino } from "@/lib/catalog/queries";
import { cataFormLabels } from "@/lib/personal/catas";

// Alta de una cata. Con ?vino=slug (botón «Apuntar en una cata» de la ficha)
// empieza con ese vino y su bodega ya enlazados; con ?bodega=slug (ficha de
// bodega), con la bodega.
export async function generateMetadata(): Promise<Metadata> {
  const { catas } = await getDictionary();
  return { title: catas.newTitle };
}

export default async function NuevaCataPage({ searchParams }: PageProps<"/[lang]/yo/catas/nueva">) {
  const { catas } = await getDictionary();
  return (
    <Container className="max-w-2xl py-6 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{catas.newTitle}</h1>
      {/* En el móvil sin tarjeta: el formulario usa todo el ancho. */}
      <Card className="mt-4 border-0 bg-transparent shadow-none sm:mt-6 sm:border sm:bg-surface sm:shadow-card">
        <CardBody className="p-0 sm:p-5">
          <Suspense fallback={<FormFallback fields={6} />}>
            <NuevaForm searchParams={searchParams} />
          </Suspense>
        </CardBody>
      </Card>
    </Container>
  );
}

async function NuevaForm({ searchParams }: Pick<PageProps<"/[lang]/yo/catas/nueva">, "searchParams">) {
  const lang = await getLocale();
  const { vino: slug, bodega: bodegaSlug } = await searchParams;
  await requireUser({ next: localePath(lang, "/yo/catas/nueva") });
  const [dict, ficha, bodega] = await Promise.all([
    getDictionary(),
    typeof slug === "string" && slug.length <= 200 ? getVino(slug) : null,
    typeof bodegaSlug === "string" && bodegaSlug.length <= 200 && typeof slug !== "string"
      ? getBodega(bodegaSlug)
      : null,
  ]);

  const values: CataFormValues = {
    fecha: hoyMadrid(),
    titulo: null,
    lugar: null,
    notas: null,
    bodegas: ficha
      ? [{ bodega_id: ficha.bodega.id, nombre: ficha.bodega.nombre }]
      : bodega
        ? [{ bodega_id: bodega.id, nombre: bodega.nombre }]
        : [],
    vinos: ficha
      ? [
          {
            vino_id: ficha.id,
            bodega_id: ficha.bodega.id,
            nombre: ficha.nombre,
            bodega_nombre: ficha.bodega.nombre,
            anio: null,
            comentario: null,
            valoracion: null,
          },
        ]
      : [],
  };

  return <CataForm lang={lang} labels={cataFormLabels(dict)} values={values} />;
}

function hoyMadrid(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
}
