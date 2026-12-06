import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CavaDiscount } from "@/components/personal/cava-discount";
import { RatingStars } from "@/components/personal/rating-stars";
import { Container } from "@/components/layout/container";
import { buttonStyles, Link, Skeleton } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { formatDate, formatNumber } from "@/i18n/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { mediaValoracion } from "@/lib/personal/catas";
import { deleteCata } from "@/lib/personal/catas-actions";
import { elegirLote } from "@/lib/personal/cava";
import { getCata, getLotesCava } from "@/lib/personal/queries";
import { isUuid } from "@/lib/personal/validation";

// Una cata del diario: fecha, lugar, bodegas, vinos con su comentario y
// valoración, y las notas generales.

// Cache Components exige al menos un parámetro para prerenderizar el shell;
// el contenido depende de la sesión y siempre se genera por petición.
export function generateStaticParams() {
  return [{ id: "__placeholder__" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const { catas } = await getDictionary();
  return { title: catas.title };
}

export default async function CataPage({ params }: PageProps<"/[lang]/yo/catas/[id]">) {
  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-8 sm:py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <CataDetalle params={params} />
      </Suspense>
    </Container>
  );
}

async function CataDetalle({ params }: Pick<PageProps<"/[lang]/yo/catas/[id]">, "params">) {
  const lang = await getLocale();
  const { id } = await params;
  await requireUser({ next: localePath(lang, `/yo/catas/${id}`) });
  if (!isUuid(id)) notFound();
  const [dict, cata] = await Promise.all([getDictionary(), getCata(id)]);
  if (!cata) notFound();
  const { catas } = dict;
  const media = mediaValoracion(cata.vinos);
  const lotes = await getLotesCava([...new Set(cata.vinos.flatMap((v) => (v.vino_id ? [v.vino_id] : [])))]);
  const fecha = formatDate(lang, cata.fecha, { dateStyle: "full" });

  return (
    <>
      <header className="flex flex-col gap-3">
        <NextLink href={localePath(lang, "/yo/catas")} className="text-sm text-muted hover:text-fg">
          ← {catas.back}
        </NextLink>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-semibold tracking-tight">{cata.titulo ?? cata.lugar ?? catas.untitled}</h1>
            <p className="text-lg first-letter:uppercase">
              <time dateTime={cata.fecha}>{fecha}</time>
              {cata.titulo && cata.lugar ? ` · ${cata.lugar}` : ""}
            </p>
          </div>
          <NextLink
            href={localePath(lang, `/yo/catas/${cata.id}/editar`)}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {catas.edit}
          </NextLink>
        </div>
      </header>

      {cata.foto_url && (
        // URL firmada de Storage (bucket privado): <img> nativo.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cata.foto_url}
          alt={catas.photo.alt}
          className="max-h-[28rem] w-full max-w-2xl rounded-card border border-border object-cover"
        />
      )}

      {cata.bodegas.length > 0 && (
        <section aria-labelledby="cata-bodegas" className="flex flex-col gap-2">
          <h2 id="cata-bodegas" className="text-xl font-semibold">
            {catas.wineries}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {cata.bodegas.map((b) => (
              <li key={b.id} className="rounded-full border border-border bg-surface px-3 py-1 text-sm">
                {b.bodega ? <Link href={localePath(lang, `/bodega/${b.bodega.slug}`)}>{b.nombre}</Link> : b.nombre}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="cata-vinos" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="cata-vinos" className="text-xl font-semibold">
            {catas.wines}
          </h2>
          {media !== null && (
            <span className="text-sm text-muted">
              {catas.average(formatNumber(lang, media, { maximumFractionDigits: 1 }))}
            </span>
          )}
        </div>
        {cata.vinos.length === 0 ? (
          <p className="text-muted">{catas.noWines}</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {cata.vinos.map((v) => {
              const titulo = [v.nombre, v.anio].filter(Boolean).join(" ");
              return (
                <li key={v.id} className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-col">
                      <h3 className="font-semibold">
                        {v.vino ? <Link href={localePath(lang, `/vino/${v.vino.slug}`)}>{titulo}</Link> : titulo}
                      </h3>
                      {v.bodega_nombre && (
                        <p className="text-sm text-muted">
                          {v.bodega ? (
                            <Link href={localePath(lang, `/bodega/${v.bodega.slug}`)}>{v.bodega_nombre}</Link>
                          ) : (
                            v.bodega_nombre
                          )}
                        </p>
                      )}
                    </div>
                    {v.valoracion && (
                      <RatingStars value={v.valoracion} label={catas.ratingOf(v.valoracion)} className="text-lg" />
                    )}
                  </div>
                  {v.comentario && <p className="max-w-prose whitespace-pre-line">{v.comentario}</p>}
                  {v.vino_id && lotes.some((l) => l.vino_id === v.vino_id) && (
                    <CavaDiscount
                      lang={lang}
                      loteId={elegirLote(lotes, v.vino_id, v.anio)?.id ?? null}
                      total={lotes.filter((l) => l.vino_id === v.vino_id).reduce((n, l) => n + l.cantidad, 0)}
                      vino={titulo}
                      labels={catas.cellar}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {cata.notas && (
        <section aria-labelledby="cata-notas" className="flex flex-col gap-2">
          <h2 id="cata-notas" className="text-xl font-semibold">
            {catas.generalNotes}
          </h2>
          <p className="max-w-prose whitespace-pre-line">{cata.notas}</p>
        </section>
      )}

      <form action={deleteCata}>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="id" value={cata.id} />
        <button type="submit" className={buttonStyles({ variant: "ghost", className: "text-danger" })}>
          {catas.delete}
        </button>
      </form>
    </>
  );
}
