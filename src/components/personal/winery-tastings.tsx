import NextLink from "next/link";
import { localePath, type Locale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import type { Dictionary } from "@/i18n/server";
import { getCatasDeBodega } from "@/lib/personal/queries";
import { RatingStars } from "./rating-stars";

// «Tus catas en esta bodega» en la ficha de bodega. Depende de la sesión: va en
// un <Suspense>. Sin sesión o sin catas no pinta nada.
export async function WineryTastings({ lang, dict, bodegaId }: { lang: Locale; dict: Dictionary; bodegaId: string }) {
  const catas = await getCatasDeBodega(bodegaId);
  if (!catas || catas.length === 0) return null;
  const t = dict.catas;

  return (
    <section aria-labelledby="winery-tastings-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="winery-tastings-heading" className="text-2xl font-semibold">
          {t.winery.title}
        </h2>
        <p className="text-sm text-muted">{t.winery.hint}</p>
      </div>
      <ol className="flex flex-col gap-3">
        {catas.map((c) => {
          const donde = [c.titulo, c.lugar].filter(Boolean).join(" · ");
          return (
            <li key={c.id} className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4">
              <NextLink href={localePath(lang, `/yo/catas/${c.id}`)} className="flex flex-col font-medium hover:underline">
                <time dateTime={c.fecha}>{formatDate(lang, c.fecha, { dateStyle: "long" })}</time>
                {donde && <span className="text-sm font-normal text-muted">{donde}</span>}
              </NextLink>
              {c.vinos.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {c.vinos.map((v) => (
                    <li key={v.id} className="flex flex-col gap-0.5">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span>{[v.nombre, v.anio].filter(Boolean).join(" ")}</span>
                        {v.valoracion && <RatingStars value={v.valoracion} label={t.ratingOf(v.valoracion)} />}
                      </span>
                      {v.comentario && <span className="line-clamp-2 text-sm text-muted">{v.comentario}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
