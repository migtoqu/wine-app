import type { Metadata } from "next";
import NextLink from "next/link";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { NuevaListaForm } from "@/components/personal/lista-forms";
import { listaFormLabels } from "@/components/personal/lista-labels";
import { Badge, Card, CardBody, EmptyState, Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { getListas } from "@/lib/personal/queries";

// Mis listas (Fase 3): crear y ver todas. Cabecera estática; el resto depende de la sesión.
export async function generateMetadata(): Promise<Metadata> {
  const { listas } = await getDictionary();
  return { title: listas.title };
}

export default async function ListasPage() {
  const lang = await getLocale();
  const dict = await getDictionary();
  const t = dict.listas;
  return (
    <Container className="flex flex-col gap-8 py-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
        <p className="max-w-prose text-muted">{t.intro}</p>
      </header>
      <Card>
        <CardBody className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t.newTitle}</h2>
          <NuevaListaForm lang={lang} labels={listaFormLabels(dict)} />
        </CardBody>
      </Card>
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <Listas lang={lang} dict={dict} />
      </Suspense>
    </Container>
  );
}

async function Listas({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  await requireUser({ next: localePath(lang, "/yo/listas") });
  const listas = await getListas();
  const t = dict.listas;
  if (listas.length === 0) return <EmptyState title={t.emptyTitle} description={t.emptyText} />;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {listas.map((l) => (
        <li key={l.id}>
          <NextLink
            href={localePath(lang, `/yo/listas/${l.id}`)}
            className="flex h-full flex-col gap-1 rounded-card border border-border bg-surface p-4 hover:border-border-strong hover:bg-surface-2"
          >
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-lg font-semibold">{l.nombre}</span>
              {l.compartida && <Badge tone="accent">{t.shared}</Badge>}
            </span>
            <span className="text-sm text-muted">{t.wines(l.num_vinos)}</span>
            {l.descripcion && <span className="line-clamp-2 text-sm">{l.descripcion}</span>}
          </NextLink>
        </li>
      ))}
    </ul>
  );
}
