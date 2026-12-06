import type { Metadata } from "next";
import NextLink from "next/link";
import { Suspense } from "react";
import { FormAlert } from "@/components/auth/form-parts";
import { Container } from "@/components/layout/container";
import { Badge, Button, buttonStyles, EmptyState, Link, Skeleton, type BadgeTone } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { getMisSugerencias } from "@/lib/personal/queries";
import type { EstadoSugerencia } from "@/lib/personal/sugerencias";
import { retirarSugerencia } from "@/lib/personal/sugerencias-actions";

// Mis sugerencias: lo enviado y la decisión del admin. Cabecera estática; el resto depende de la sesión.
export async function generateMetadata(): Promise<Metadata> {
  const { sugerencias } = await getDictionary();
  return { title: sugerencias.title, robots: { index: false } };
}

const TONO: Record<EstadoSugerencia, BadgeTone> = {
  pendiente: "primary",
  aceptada: "success",
  rechazada: "warning",
};

export default async function SugerenciasPage({ searchParams }: PageProps<"/[lang]/yo/sugerencias">) {
  const lang = await getLocale();
  const dict = await getDictionary();
  const t = dict.sugerencias;
  return (
    <Container className="flex flex-col gap-8 py-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
        <p className="max-w-prose text-muted">{t.intro}</p>
        <div className="flex flex-wrap gap-2">
          <NextLink
            href={`${localePath(lang, "/sugerir")}?tipo=vino_nuevo`}
            className={buttonStyles({ size: "sm", variant: "secondary" })}
          >
            {t.missingWine}
          </NextLink>
          <NextLink
            href={`${localePath(lang, "/sugerir")}?tipo=bodega_nueva`}
            className={buttonStyles({ size: "sm", variant: "secondary" })}
          >
            {t.missingWinery}
          </NextLink>
        </div>
      </header>
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <Lista lang={lang} dict={dict} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Lista({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: PageProps<"/[lang]/yo/sugerencias">["searchParams"];
}) {
  const user = await requireUser({ next: localePath(lang, "/yo/sugerencias") });
  const [{ ok }, items] = await Promise.all([searchParams, getMisSugerencias(user.id)]);
  const t = dict.sugerencias;
  return (
    <>
      {ok === "enviada" && <FormAlert tone="success">{t.sent}</FormAlert>}
      {items.length === 0 ? (
        <EmptyState title={t.emptyTitle} description={t.emptyText} />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((s) => {
            const estado = s.estado as EstadoSugerencia;
            const ficha = s.vino
              ? { href: localePath(lang, `/vino/${s.vino.slug}`), nombre: s.vino.nombre }
              : s.bodega
                ? { href: localePath(lang, `/bodega/${s.bodega.slug}`), nombre: s.bodega.nombre }
                : null;
            return (
              <li key={s.id} className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONO[estado]}>{t.estados[estado]}</Badge>
                  <Badge>{t.tipos[s.tipo as keyof typeof t.tipos]}</Badge>
                  {s.campo && <span className="text-sm text-muted">{t.campos[s.campo as keyof typeof t.campos]}</span>}
                </div>
                <p className="text-lg font-semibold">
                  {ficha ? <Link href={ficha.href}>{ficha.nombre}</Link> : s.nombre}
                  {s.bodega_nombre && <span className="font-normal text-muted"> · {s.bodega_nombre}</span>}
                </p>
                <p className="max-w-prose whitespace-pre-line">{s.texto}</p>
                {s.url && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="break-all text-sm underline decoration-1 underline-offset-4"
                  >
                    {s.url}
                  </a>
                )}
                {s.respuesta && (
                  <div className="rounded-control bg-surface-2 px-3 py-2 text-sm">
                    <span className="font-medium">{t.reply}: </span>
                    <span className="whitespace-pre-line">{s.respuesta}</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-muted">{t.sentOn(formatDate(lang, s.created_at, { dateStyle: "medium" }))}</span>
                  {estado === "pendiente" && (
                    <form action={retirarSugerencia}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="id" value={s.id} />
                      <Button type="submit" size="sm" variant="ghost">
                        {t.withdraw}
                      </Button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
