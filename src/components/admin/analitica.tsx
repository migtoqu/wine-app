import NextLink from "next/link";
import type { AdminDictionary } from "@/i18n/dictionaries/admin/es";
import { localePath, type Locale } from "@/i18n/config";
import { formatDate, formatNumber } from "@/i18n/format";
import {
  alturaBarra,
  hoyMadrid,
  rellenarDias,
  TIPOS_METRICA,
  totalesPorTipo,
  type ResumenAnalitica,
} from "@/lib/analitica/metricas";
import { cn } from "@/lib/cn";

type Props = {
  lang: Locale;
  labels: AdminDictionary["analitica"];
  resumen: ResumenAnalitica;
  dias: number;
  /** Con bodega concreta se ocultan los rankings de bodegas. */
  porBodega?: boolean;
};

function Ranking({
  title,
  empty,
  items,
}: {
  title: string;
  empty: string;
  items: { key: string; label: string; href?: string; value: string }[];
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="eyebrow text-primary">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ol className="divide-y divide-border border-y border-border">
          {items.map((it) => (
            <li key={it.key} className="flex items-baseline justify-between gap-4 py-2 text-sm">
              {it.href ? (
                <NextLink href={it.href} className="min-w-0 truncate hover:underline">
                  {it.label}
                </NextLink>
              ) : (
                <span className="min-w-0 truncate">{it.label}</span>
              )}
              <span className="shrink-0 tabular-nums text-muted">{it.value}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// Totales por tipo, barras por día y rankings. Sin gráficos de terceros: barras CSS.
export function PanelAnalitica({ lang, labels, resumen, dias, porBodega }: Props) {
  const serie = rellenarDias(resumen.por_dia, dias, hoyMadrid());
  const totales = totalesPorTipo(serie);
  const max = Math.max(0, ...serie.map((d) => d.total));
  const n = (v: number) => formatNumber(lang, v);
  const dia = (d: string) => formatDate(lang, `${d}T12:00:00Z`, { day: "numeric", month: "short" });

  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-2 gap-px border border-border bg-border lg:grid-cols-5">
        {TIPOS_METRICA.map((t) => (
          <div key={t} className="flex flex-col gap-1 bg-surface p-4">
            <dt className="text-xs text-muted">{labels.types[t]}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{n(totales[t])}</dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-3">
        <h2 className="eyebrow text-primary">{labels.perDay}</h2>
        {max === 0 ? (
          <p className="text-sm text-muted">{labels.empty}</p>
        ) : (
          <div role="img" aria-label={labels.perDay} className="flex h-32 items-end gap-px border-b border-border">
            {serie.map((d) => (
              <div
                key={d.dia}
                title={`${dia(d.dia)}: ${n(d.total)}`}
                className={cn("min-w-px flex-1 bg-cta", d.total === 0 && "opacity-0")}
                style={{ height: `${alturaBarra(d.total, max)}%` }}
              />
            ))}
          </div>
        )}
        {max > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted hover:text-fg">{labels.perDayTable}</summary>
            <div className="mt-3 max-h-96 overflow-auto border border-border">
              <table className="w-full text-left tabular-nums">
                <thead className="sticky top-0 bg-surface-2 text-xs text-muted">
                  <tr>
                    <th className="p-2 font-medium">{labels.date}</th>
                    {TIPOS_METRICA.map((t) => (
                      <th key={t} className="p-2 text-right font-medium">
                        {labels.types[t]}
                      </th>
                    ))}
                    <th className="p-2 text-right font-medium">{labels.total}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[...serie].reverse().map((d) => (
                    <tr key={d.dia}>
                      <td className="p-2">{dia(d.dia)}</td>
                      {TIPOS_METRICA.map((t) => (
                        <td key={t} className="p-2 text-right">
                          {n(d[t])}
                        </td>
                      ))}
                      <td className="p-2 text-right font-medium">{n(d.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      <div className={cn("grid gap-8", !porBodega && "lg:grid-cols-3", porBodega && "lg:grid-cols-2")}>
        <Ranking
          title={labels.topShops}
          empty={labels.empty}
          items={resumen.top_tiendas.map((t) => ({ key: t.id, label: t.nombre, value: `${n(t.veces)} ${labels.clicks}` }))}
        />
        {!porBodega && (
          <Ranking
            title={labels.topWineries}
            empty={labels.empty}
            items={resumen.top_bodegas.map((b) => ({
              key: b.id,
              label: b.nombre,
              href: localePath(lang, `/admin/bodegas/${b.id}`),
              value: `${n(b.clics)} ${labels.clicks} · ${n(b.visitas)} ${labels.visits}`,
            }))}
          />
        )}
        <Ranking
          title={labels.topWines}
          empty={labels.empty}
          items={resumen.top_vinos.map((v) => ({
            key: v.id,
            label: v.nombre,
            href: v.slug ? localePath(lang, `/vino/${v.slug}`) : undefined,
            value: `${n(v.veces)} ${labels.visits}`,
          }))}
        />
      </div>
    </div>
  );
}
