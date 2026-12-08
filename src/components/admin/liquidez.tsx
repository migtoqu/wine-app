import NextLink from "next/link";
import type { AdminDictionary } from "@/i18n/dictionaries/admin/es";
import { localePath, type Locale } from "@/i18n/config";
import { formatNumber } from "@/i18n/format";
import { porcentaje, type Reparto, type ResumenLiquidez } from "@/lib/analitica/liquidez";

type Props = { lang: Locale; labels: AdminDictionary["liquidez"]; resumen: ResumenLiquidez };

const MAX_TIENDAS = 40;

function Cifras({
  title,
  total,
  r,
  labels,
  lang,
}: {
  title: string;
  total: number;
  r: Reparto;
  labels: Props["labels"];
  lang: Locale;
}) {
  const n = (v: number) => formatNumber(lang, v);
  const celdas = [
    { k: "cero", label: labels.shops(0), v: r.cero },
    { k: "una", label: labels.shops(1), v: r.una },
    { k: "dos", label: labels.shops(2), v: r.dos },
    { k: "tres", label: labels.shopsOrMore(3), v: r.tres_o_mas },
  ];
  return (
    <section className="flex flex-col gap-3">
      <h2 className="eyebrow text-primary">{title}</h2>
      <dl className="grid grid-cols-2 gap-px border border-border bg-border lg:grid-cols-5">
        {celdas.map((c) => (
          <div key={c.k} className="flex flex-col gap-1 bg-surface p-4">
            <dt className="text-xs text-muted">{c.label}</dt>
            <dd className="text-3xl font-semibold tabular-nums">{n(c.v)}</dd>
            <dd className="text-xs text-muted tabular-nums">{porcentaje(c.v, total)} %</dd>
          </div>
        ))}
        <div className="flex flex-col gap-1 bg-surface-2 p-4">
          <dt className="text-xs text-muted">{labels.noPrice}</dt>
          <dd className="text-3xl font-semibold tabular-nums">{porcentaje(r.cero, total)} %</dd>
          <dd className="text-xs text-muted">{labels.noPricePct}</dd>
        </div>
      </dl>
    </section>
  );
}

function Lista({
  title,
  col,
  items,
  labels,
  lang,
}: {
  title: string;
  col: string;
  items: { id: string; nombre: string; slug: string | null; tiendas: number; valor: number }[];
  labels: Props["labels"];
  lang: Locale;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="eyebrow text-primary">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{labels.empty}</p>
      ) : (
        <div className="max-h-[32rem] overflow-auto border border-border">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="sticky top-0 bg-surface-2 text-xs text-muted">
              <tr>
                <th className="p-2 font-medium">{labels.wineCol}</th>
                <th className="p-2 text-right font-medium">{col}</th>
                <th className="p-2 text-right font-medium">{labels.shopsCol}</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((v) => (
                <tr key={v.id}>
                  <td className="max-w-0 truncate p-2">{v.nombre}</td>
                  <td className="p-2 text-right">{formatNumber(lang, v.valor)}</td>
                  <td className="p-2 text-right">{v.tiendas}</td>
                  <td className="whitespace-nowrap p-2 text-right">
                    {v.slug && (
                      <NextLink href={localePath(lang, `/vino/${v.slug}`)} className="hover:underline">
                        {labels.openWine}
                      </NextLink>
                    )}
                    {" · "}
                    <NextLink href={localePath(lang, `/admin/vinos/${v.id}`)} className="hover:underline">
                      {labels.editWine}
                    </NextLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function PanelLiquidez({ lang, labels, resumen }: Props) {
  const n = (v: number) => formatNumber(lang, v);
  const v = resumen.reparto_vistos;
  const pctTop = porcentaje(v.tres_o_mas, v.total);
  const pctSinPrecio = porcentaje(resumen.reparto.cero, resumen.total);
  const tiendas = resumen.por_tienda.filter((t) => t.ofertas > 0);
  const ocultas = resumen.por_tienda.length - tiendas.length;
  const hayVisitas = resumen.mas_vistos.length > 0;

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted tabular-nums">
        {n(resumen.total)} {labels.wines}
      </p>

      <Cifras title={labels.all} total={resumen.total} r={resumen.reparto} labels={labels} lang={lang} />
      <Cifras title={labels.only75} total={resumen.total} r={resumen.reparto_75} labels={labels} lang={lang} />
      {v.total > 0 && (
        <div className="flex flex-col gap-1">
          <Cifras title={labels.viewed} total={v.total} r={v} labels={labels} lang={lang} />
          <p className="text-xs text-muted">{labels.viewedNote(v.total)}</p>
        </div>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="eyebrow text-primary">{labels.goalsTitle}</h2>
        <ul className="divide-y divide-border border-y border-border text-sm">
          <li className="flex items-baseline justify-between gap-4 py-2">
            <span>{labels.goalTop}</span>
            <span className="shrink-0 tabular-nums text-muted">
              {labels.now}: {v.total > 0 ? `${pctTop} %` : "—"}
            </span>
          </li>
          <li className="flex items-baseline justify-between gap-4 py-2">
            <span>{labels.goalNoPrice}</span>
            <span className="shrink-0 tabular-nums text-muted">
              {labels.now}: {pctSinPrecio} %
            </span>
          </li>
        </ul>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h2 className="eyebrow text-primary">{labels.byShop}</h2>
          <div className="max-h-[32rem] overflow-auto border border-border">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="sticky top-0 bg-surface-2 text-xs text-muted">
                <tr>
                  <th className="p-2 font-medium">{labels.shopCol}</th>
                  <th className="p-2 text-right font-medium">{labels.winesCol}</th>
                  <th className="p-2 text-right font-medium">{labels.offersCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tiendas.slice(0, MAX_TIENDAS).map((t) => (
                  <tr key={t.id}>
                    <td className="max-w-0 truncate p-2">{t.nombre}</td>
                    <td className="p-2 text-right">{n(t.vinos)}</td>
                    <td className="p-2 text-right">{n(t.ofertas)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ocultas > 0 && <p className="text-xs text-muted">{labels.shopsHidden(ocultas)}</p>}
        </section>

        <div className="flex flex-col gap-3">
          {hayVisitas ? (
            <Lista
              title={labels.topViewed}
              col={labels.visitsCol}
              labels={labels}
              lang={lang}
              items={resumen.mas_vistos.map((x) => ({ ...x, valor: x.visitas }))}
            />
          ) : (
            <p className="text-sm text-muted">{labels.noVisits}</p>
          )}
        </div>
      </div>

      {!hayVisitas && (
        <Lista
          title={labels.topAwarded}
          col={labels.awardsCol}
          labels={labels}
          lang={lang}
          items={resumen.mas_premiados.map((x) => ({ ...x, valor: x.premios }))}
        />
      )}
    </div>
  );
}
