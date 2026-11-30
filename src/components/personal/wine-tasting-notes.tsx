import NextLink from "next/link";
import { localePath, type Locale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import type { Dictionary } from "@/i18n/server";
import { getNotasCataDeVino } from "@/lib/personal/queries";
import { RatingStars } from "./rating-stars";

// «Notas de la cata» en la ficha de un vino: lo que el usuario apuntó de él en
// su diario. Depende de la sesión: va siempre dentro de un <Suspense>. Sin
// sesión o sin notas no pinta nada.
export async function WineTastingNotes({ lang, dict, vinoId }: { lang: Locale; dict: Dictionary; vinoId: string }) {
  const notas = await getNotasCataDeVino(vinoId);
  if (!notas || notas.length === 0) return null;
  const { catas } = dict;

  return (
    <section aria-labelledby="tasting-notes-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="tasting-notes-heading" className="text-2xl font-semibold">
          {catas.wineNotes.title}
        </h2>
        <p className="text-sm text-muted">{catas.wineNotes.hint}</p>
      </div>
      <ol className="flex flex-col gap-3">
        {notas.map((n) => {
          const donde = [n.cata.titulo, n.cata.lugar].filter(Boolean).join(" · ");
          return (
            <li key={n.id} className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <NextLink
                  href={localePath(lang, `/yo/catas/${n.cata.id}`)}
                  className="flex flex-col font-medium hover:underline"
                >
                  <time dateTime={n.cata.fecha}>{formatDate(lang, n.cata.fecha, { dateStyle: "long" })}</time>
                  {(donde || n.anio) && (
                    <span className="text-sm font-normal text-muted">
                      {[donde, n.anio].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </NextLink>
                {n.valoracion && <RatingStars value={n.valoracion} label={catas.ratingOf(n.valoracion)} className="text-lg" />}
              </div>
              {n.comentario && <p className="max-w-prose whitespace-pre-line">{n.comentario}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
