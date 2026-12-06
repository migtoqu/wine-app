import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormFallback } from "@/components/auth/auth-shell";
import { Container } from "@/components/layout/container";
import { CataForm } from "@/components/personal/cata-form";
import { Card, CardBody } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { cataFormLabels } from "@/lib/personal/catas";
import { getCata } from "@/lib/personal/queries";
import { isUuid } from "@/lib/personal/validation";

// Cache Components exige al menos un parámetro para prerenderizar el shell.
export function generateStaticParams() {
  return [{ id: "__placeholder__" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const { catas } = await getDictionary();
  return { title: catas.editTitle };
}

export default async function EditCataPage({ params }: PageProps<"/[lang]/yo/catas/[id]/editar">) {
  const { catas } = await getDictionary();
  return (
    <Container className="max-w-2xl py-6 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{catas.editTitle}</h1>
      <Card className="mt-4 border-0 bg-transparent shadow-none sm:mt-6 sm:border sm:bg-surface sm:shadow-card">
        <CardBody className="p-0 sm:p-5">
          <Suspense fallback={<FormFallback fields={6} />}>
            <EditForm params={params} />
          </Suspense>
        </CardBody>
      </Card>
    </Container>
  );
}

async function EditForm({ params }: Pick<PageProps<"/[lang]/yo/catas/[id]/editar">, "params">) {
  const lang = await getLocale();
  const { id } = await params;
  await requireUser({ next: localePath(lang, `/yo/catas/${id}/editar`) });
  if (!isUuid(id)) notFound();
  const [dict, cata] = await Promise.all([getDictionary(), getCata(id)]);
  if (!cata) notFound();

  return (
    <CataForm
      lang={lang}
      labels={cataFormLabels(dict)}
      values={{
        id: cata.id,
        fecha: cata.fecha,
        titulo: cata.titulo,
        lugar: cata.lugar,
        notas: cata.notas,
        foto_url: cata.foto_url,
        bodegas: cata.bodegas.map(({ bodega_id, nombre }) => ({ bodega_id, nombre })),
        vinos: cata.vinos.map(({ vino_id, bodega_id, nombre, bodega_nombre, anio, comentario, valoracion }) => ({
          vino_id,
          bodega_id,
          nombre,
          bodega_nombre,
          anio,
          comentario,
          valoracion,
        })),
      }}
    />
  );
}
