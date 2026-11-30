import type { Metadata } from "next";
import NextLink from "next/link";
import { Suspense } from "react";
import { RatingStars } from "@/components/personal/rating-stars";
import { Container } from "@/components/layout/container";
import { buttonStyles, EmptyState, Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { formatDate, formatNumber } from "@/i18n/format";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";
import { cn } from "@/lib/cn";
import {
  groupByMonth,
  mediaValoracion,
  parseCatasParams,
  semanasDelMes,
  sumarMes,
  type VistaCatas,
} from "@/lib/personal/catas";
import { getCatas, type CataResumen } from "@/lib/personal/queries";

// Diario de catas: las catas del usuario en lista (por meses, de la más
// reciente a la más antigua) o en un calendario mensual
// (?vista=calendario&mes=AAAA-MM). Cabecera estática; el resto depende de la
// sesión y de la URL y va en <Suspense>.
export async function generateMetadata(): Promise<Metadata> {
  const { catas } = await getDictionary();
  return { title: catas.title };
}

export default async function CatasPage({ searchParams }: PageProps<"/[lang]/yo/catas">) {
  const lang = await getLocale();
  const { catas } = await getDictionary();

  return (
    <Container className="flex flex-col gap-8 py-12">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">{catas.title}</h1>
          <NextLink href={localePath(lang, "/yo/catas/nueva")} className={buttonStyles({ size: "sm" })}>
            {catas.add}
          </NextLink>
        </div>
        <p className="max-w-prose text-muted">{catas.intro}</p>
      </header>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Diario searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

// Fecha de hoy en España (AAAA-MM-DD).
function hoyMadrid(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
}

async function Diario({ searchParams }: Pick<PageProps<"/[lang]/yo/catas">, "searchParams">) {
  const lang = await getLocale();
  await requireUser({ next: localePath(lang, "/yo/catas") });
  const [dict, lista, params] = await Promise.all([getDictionary(), getCatas(), searchParams]);
  const { catas } = dict;

  if (lista.length === 0) {
    return (
      <EmptyState
        title={catas.empty}
        description={catas.emptyHint}
        action={
          <NextLink href={localePath(lang, "/yo/catas/nueva")} className={buttonStyles({ variant: "secondary" })}>
            {catas.add}
          </NextLink>
        }
      />
    );
  }

  const hoy = hoyMadrid();
  const { vista, mes } = parseCatasParams(params, hoy.slice(0, 7));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg font-semibold">{catas.count(lista.length)}</p>
        <VistaToggle lang={lang} dict={dict} vista={vista} mes={mes} />
      </div>
      {vista === "calendario" ? (
        <Calendario lang={lang} dict={dict} lista={lista} mes={mes} hoy={hoy} />
      ) : (
        <Lista lang={lang} dict={dict} lista={lista} />
      )}
    </div>
  );
}

const hrefVista = (lang: Locale, vista: VistaCatas, mes?: string) =>
  vista === "lista"
    ? localePath(lang, "/yo/catas")
    : `${localePath(lang, "/yo/catas")}?vista=calendario${mes ? `&mes=${mes}` : ""}`;

function VistaToggle({ lang, dict, vista, mes }: { lang: Locale; dict: Dictionary; vista: VistaCatas; mes: string }) {
  const { views } = dict.catas;
  const opciones: { value: VistaCatas; label: string }[] = [
    { value: "lista", label: views.list },
    { value: "calendario", label: views.calendar },
  ];
  return (
    <nav aria-label={views.label} className="inline-flex rounded-full border border-border-strong p-1">
      {opciones.map((o) => (
        <NextLink
          key={o.value}
          href={hrefVista(lang, o.value, o.value === "calendario" ? mes : undefined)}
          aria-current={vista === o.value ? "page" : undefined}
          className={cn(
            "inline-flex min-h-9 items-center rounded-full px-4 text-sm font-medium",
            vista === o.value ? "bg-primary text-primary-fg" : "text-fg hover:bg-surface-2",
          )}
        >
          {o.label}
        </NextLink>
      ))}
    </nav>
  );
}

function Lista({ lang, dict, lista }: { lang: Locale; dict: Dictionary; lista: CataResumen[] }) {
  return (
    <div className="flex flex-col gap-10">
      {groupByMonth(lista).map(({ mes, catas: delMes }) => (
        <section key={mes} aria-labelledby={`mes-${mes}`} className="flex flex-col gap-3">
          <h2 id={`mes-${mes}`} className="text-xl font-semibold first-letter:uppercase">
            {formatDate(lang, `${mes}-15`, { month: "long", year: "numeric" })}
          </h2>
          <ol className="flex flex-col gap-3">
            {delMes.map((cata) => (
              <CataItem key={cata.id} lang={lang} dict={dict} cata={cata} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

// Calendario mensual de lunes a domingo. En pantallas anchas cada día muestra
// sus catas; en el móvil, un punto, y la lista del mes va debajo.
function Calendario({
  lang,
  dict,
  lista,
  mes,
  hoy,
}: {
  lang: Locale;
  dict: Dictionary;
  lista: CataResumen[];
  mes: string;
  hoy: string;
}) {
  const { catas } = dict;
  const cal = catas.calendar;
  const porDia = new Map<string, CataResumen[]>();
  for (const c of [...lista].reverse()) porDia.set(c.fecha, [...(porDia.get(c.fecha) ?? []), c]);
  const delMes = lista.filter((c) => c.fecha.startsWith(mes));
  const semanas = semanasDelMes(mes);
  // 2024-01-01 fue lunes: nombres cortos de lunes a domingo.
  const diasSemana = Array.from({ length: 7 }, (_, i) => ({
    corto: formatDate(lang, `2024-01-0${i + 1}`, { weekday: "short" }),
    largo: formatDate(lang, `2024-01-0${i + 1}`, { weekday: "long" }),
  }));
  const titulo = formatDate(lang, `${mes}-15`, { month: "long", year: "numeric" });
  const nav = buttonStyles({ variant: "ghost", size: "sm" });

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="calendario-mes" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="calendario-mes" className="text-xl font-semibold first-letter:uppercase">
            {titulo}
          </h2>
          <div className="flex items-center gap-1">
            <NextLink href={hrefVista(lang, "calendario", sumarMes(mes, -1))} className={nav} aria-label={cal.prev}>
              ←
            </NextLink>
            {mes !== hoy.slice(0, 7) && (
              <NextLink href={hrefVista(lang, "calendario")} className={nav}>
                {cal.today}
              </NextLink>
            )}
            <NextLink href={hrefVista(lang, "calendario", sumarMes(mes, 1))} className={nav} aria-label={cal.next}>
              →
            </NextLink>
          </div>
        </div>

        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr>
              {diasSemana.map((d) => (
                <th key={d.largo} scope="col" className="pb-2 text-xs font-medium text-muted uppercase">
                  <abbr title={d.largo} className="no-underline">
                    {d.corto}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {semanas.map((semana) => (
              <tr key={semana[0].fecha}>
                {semana.map(({ fecha, delMes: enMes }) => {
                  const delDia = porDia.get(fecha) ?? [];
                  const etiqueta = catas.calendar.day(formatDate(lang, fecha, { dateStyle: "full" }), delDia.length);
                  const numero = (
                    <span
                      className={cn(
                        "inline-flex size-7 items-center justify-center rounded-full text-sm",
                        fecha === hoy && "bg-primary font-semibold text-primary-fg",
                        fecha !== hoy && delDia.length > 0 && "font-semibold",
                      )}
                    >
                      {Number(fecha.slice(8))}
                    </span>
                  );
                  return (
                    <td
                      key={fecha}
                      className={cn(
                        "h-14 border border-border p-1 align-top sm:h-28",
                        enMes ? "bg-surface" : "bg-transparent text-muted opacity-60",
                      )}
                    >
                      {delDia.length === 0 ? (
                        numero
                      ) : (
                        <div className="flex flex-col items-center gap-1 sm:items-start">
                          {/* Móvil: el día entero lleva a la (primera) cata. */}
                          <NextLink
                            href={localePath(lang, `/yo/catas/${delDia[0].id}`)}
                            aria-label={etiqueta}
                            className="flex flex-col items-center gap-0.5 rounded-control sm:hidden"
                          >
                            {numero}
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
                          </NextLink>
                          <span className="hidden sm:inline">{numero}</span>
                          <ul className="hidden w-full flex-col gap-1 sm:flex">
                            {delDia.slice(0, 2).map((c) => (
                              <li key={c.id}>
                                <NextLink
                                  href={localePath(lang, `/yo/catas/${c.id}`)}
                                  className="block truncate rounded-control bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-primary-soft-fg hover:underline"
                                >
                                  {c.titulo ?? c.lugar ?? catas.untitled}
                                </NextLink>
                              </li>
                            ))}
                            {delDia.length > 2 && (
                              <li className="px-1.5 text-xs text-muted">{cal.more(delDia.length - 2)}</li>
                            )}
                          </ul>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {delMes.length === 0 ? (
        <p className="text-muted">{cal.monthEmpty}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {[...delMes].reverse().map((cata) => (
            <CataItem key={cata.id} lang={lang} dict={dict} cata={cata} />
          ))}
        </ol>
      )}
    </div>
  );
}

function CataItem({ lang, dict, cata }: { lang: Locale; dict: Dictionary; cata: CataResumen }) {
  const { catas } = dict;
  const media = mediaValoracion(cata.vinos);
  const titulo = cata.titulo ?? cata.lugar ?? catas.untitled;
  const subtitulo = [cata.titulo ? cata.lugar : null, cata.bodegas.map((b) => b.nombre).join(", ") || null]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <NextLink
        href={localePath(lang, `/yo/catas/${cata.id}`)}
        className="flex gap-4 rounded-card border border-border bg-surface p-4 hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Hoja de calendario con el día. */}
        <time
          dateTime={cata.fecha}
          className="flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-control border border-border text-center"
        >
          <span className="w-full bg-primary py-0.5 text-xs font-semibold uppercase text-primary-fg">
            {formatDate(lang, cata.fecha, { weekday: "short" })}
          </span>
          <span className="py-1 text-2xl font-semibold leading-tight">
            {formatDate(lang, cata.fecha, { day: "numeric" })}
          </span>
        </time>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="font-semibold">{titulo}</h3>
          {subtitulo && <p className="text-sm text-muted">{subtitulo}</p>}
          {cata.vinos.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
              <span>{catas.wineCount(cata.vinos.length)}</span>
              {media !== null && (
                <RatingStars
                  value={Math.round(media)}
                  label={catas.average(formatNumber(lang, media, { maximumFractionDigits: 1 }))}
                />
              )}
            </p>
          )}
        </div>
      </NextLink>
    </li>
  );
}
