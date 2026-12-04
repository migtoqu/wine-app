import type { Metadata } from "next";
import NextLink from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { CompartirLista, EditarListaForm } from "@/components/personal/lista-forms";
import { listaFormLabels } from "@/components/personal/lista-labels";
import { buttonStyles, Card, CardBody, EmptyState, Link, Skeleton } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { deleteLista, moveVinoEnLista, removeVinoDeLista } from "@/lib/personal/listas-actions";
import { getLista } from "@/lib/personal/queries";
import { isUuid } from "@/lib/personal/validation";

// Una lista: sus vinos (ordenar y quitar), nombre y descripción, compartir y borrar.

export function generateStaticParams() {
  return [{ id: "__placeholder__" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const { listas } = await getDictionary();
  return { title: listas.title };
}

export default async function ListaPage({ params }: PageProps<"/[lang]/yo/listas/[id]">) {
  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-8 sm:py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Lista params={params} />
      </Suspense>
    </Container>
  );
}

// Origen público de la app para el enlace compartido (detrás del proxy de Vercel, x-forwarded-*).
async function origen(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const iconBtn =
  "inline-grid size-9 place-items-center rounded-control border border-border-strong bg-surface text-sm hover:bg-surface-2 disabled:opacity-40";

async function Lista({ params }: Pick<PageProps<"/[lang]/yo/listas/[id]">, "params">) {
  const lang = await getLocale();
  const { id } = await params;
  await requireUser({ next: localePath(lang, `/yo/listas/${id}`) });
  if (!isUuid(id)) notFound();
  const [dict, lista] = await Promise.all([getDictionary(), getLista(id)]);
  if (!lista) notFound();
  const t = dict.listas;
  const url = lista.token_compartir ? `${await origen()}${localePath(lang, `/lista/${lista.token_compartir}`)}` : null;

  return (
    <>
      <header className="flex flex-col gap-2">
        <NextLink href={localePath(lang, "/yo/listas")} className="text-sm text-muted hover:text-fg">
          ← {t.back}
        </NextLink>
        <h1 className="text-3xl font-semibold tracking-tight">{lista.nombre}</h1>
        {lista.descripcion && <p className="max-w-prose whitespace-pre-line text-muted">{lista.descripcion}</p>}
        <p className="text-sm text-muted">{t.wines(lista.vinos.length)}</p>
      </header>

      <section aria-label={t.title} className="flex flex-col gap-3">
        {lista.vinos.length === 0 ? (
          <EmptyState title={t.noWines} />
        ) : (
          <ol className="flex flex-col gap-2">
            {lista.vinos.map((v, i) => (
              <li
                key={v.vino_id}
                className="flex items-center gap-3 rounded-card border border-border bg-surface px-3 py-2"
              >
                <span className="w-6 text-right text-sm tabular-nums text-muted">{i + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link href={localePath(lang, `/vino/${v.vino.slug}`)} className="truncate font-semibold">
                    {v.vino.nombre}
                  </Link>
                  <span className="truncate text-sm text-muted">
                    {[v.vino.bodega.nombre, v.vino.denominacion?.nombre].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <form action={moveVinoEnLista} className="contents">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="lista" value={lista.id} />
                  <input type="hidden" name="vino" value={v.vino_id} />
                  <button
                    type="submit"
                    name="delta"
                    value="-1"
                    disabled={i === 0}
                    aria-label={t.moveUp(v.vino.nombre)}
                    className={iconBtn}
                  >
                    ↑
                  </button>
                  <button
                    type="submit"
                    name="delta"
                    value="1"
                    disabled={i === lista.vinos.length - 1}
                    aria-label={t.moveDown(v.vino.nombre)}
                    className={iconBtn}
                  >
                    ↓
                  </button>
                </form>
                <form action={removeVinoDeLista}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="lista" value={lista.id} />
                  <input type="hidden" name="vino" value={v.vino_id} />
                  <button type="submit" aria-label={t.remove(v.vino.nombre)} className={iconBtn}>
                    ✕
                  </button>
                </form>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Card>
        <CardBody className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t.share.title}</h2>
          <CompartirLista lang={lang} id={lista.id} url={url} labels={{ ...t.share, error: t.errors.generic }} />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t.edit}</h2>
          <EditarListaForm
            lang={lang}
            id={lista.id}
            nombre={lista.nombre}
            descripcion={lista.descripcion}
            labels={listaFormLabels(dict)}
          />
        </CardBody>
      </Card>

      <form action={deleteLista}>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="id" value={lista.id} />
        <button type="submit" className={buttonStyles({ variant: "ghost", className: "text-danger" })}>
          {t.delete}
        </button>
      </form>
    </>
  );
}
