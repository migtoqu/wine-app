import type { Metadata } from "next";
import NextLink from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { Badge, buttonStyles, EmptyState, Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { createPublicClient } from "@/lib/catalog/public-client";
import type { CrianzaVino, TipoVino } from "@/lib/catalog/types";
import { isShareToken } from "@/lib/personal/listas";

// Lista compartida por enlace (/lista/<token>): pública y de solo lectura. Sin
// caché: si su autor deja de compartirla, el enlace deja de funcionar al momento.

export function generateStaticParams() {
  return [{ token: "__placeholder__" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const { listas } = await getDictionary();
  // El enlace es privado: que no lo indexe nadie.
  return { title: listas.public.anonymous, robots: { index: false, follow: false } };
}

type ListaPublica = {
  nombre: string;
  descripcion: string | null;
  autor: string | null;
  updated_at: string;
  vinos: {
    slug: string;
    nombre: string;
    tipo: TipoVino;
    crianza: CrianzaVino | null;
    bodega: string;
    denominacion: string | null;
  }[];
};

export default async function ListaCompartidaPage({ params }: PageProps<"/[lang]/lista/[token]">) {
  return (
    <Container className="flex max-w-3xl flex-col gap-8 py-8 sm:py-12">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Lista params={params} />
      </Suspense>
    </Container>
  );
}

async function leer(token: string): Promise<ListaPublica | null> {
  if (!isShareToken(token)) return null;
  const { data, error } = await createPublicClient().rpc("lista_compartida", { p_token: token });
  if (error) throw new Error(`lista_compartida: ${error.message}`);
  return (data as ListaPublica | null) ?? null;
}

async function Lista({ params }: Pick<PageProps<"/[lang]/lista/[token]">, "params">) {
  await connection();
  const [{ token }, lang, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const lista = await leer(token);
  const t = dict.listas.public;
  if (!lista) {
    return (
      <EmptyState
        as="h1"
        title={t.notFoundTitle}
        description={t.notFoundText}
        action={
          <NextLink href={localePath(lang)} className={buttonStyles()}>
            {dict.notFound.back}
          </NextLink>
        }
      />
    );
  }
  return <Contenido lang={lang} dict={dict} lista={lista} />;
}

function Contenido({ lang, dict, lista }: { lang: Locale; dict: Dictionary; lista: ListaPublica }) {
  const t = dict.listas;
  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted">
          {lista.autor ? t.public.by(lista.autor) : t.public.anonymous}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{lista.nombre}</h1>
        {lista.descripcion && <p className="max-w-prose whitespace-pre-line">{lista.descripcion}</p>}
        <p className="text-sm text-muted">
          {[t.wines(lista.vinos.length), t.public.updated(formatDate(lang, lista.updated_at, { dateStyle: "long" }))].join(
            " · ",
          )}
        </p>
      </header>
      {lista.vinos.length === 0 ? (
        <EmptyState title={t.noWines} />
      ) : (
        <ol className="flex flex-col gap-2">
          {lista.vinos.map((v, i) => (
            <li key={v.slug} className="flex items-center gap-3 rounded-card border border-border bg-surface px-4 py-3">
              <span className="w-6 text-right text-sm tabular-nums text-muted">{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <NextLink
                  href={localePath(lang, `/vino/${v.slug}`)}
                  className="font-semibold underline-offset-4 hover:underline"
                >
                  {v.nombre}
                </NextLink>
                <span className="text-sm text-muted">{[v.bodega, v.denominacion].filter(Boolean).join(" · ")}</span>
                <span className="flex flex-wrap gap-1.5">
                  <Badge tone="primary">{dict.catalog.wineTypes[v.tipo]}</Badge>
                  {v.crianza && <Badge tone="accent">{dict.catalog.agings[v.crianza]}</Badge>}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
