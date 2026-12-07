import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { formatDate, formatNumber } from "@/i18n/format";
import type { ResenaExterna } from "@/lib/catalog/types";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui";
import { ExternalIcon } from "./icons";

// Reseñas externas (SCOPE §5.4): medio, autor, puntuación, añada, fecha y enlace a la reseña.
// Solo hechos: la nota de cata se lee en la web del medio (docs/SOURCES.md, «Política de textos»).

type Labels = Dictionary["catalog"]["reviews"];

function ReviewItem({
  lang,
  labels,
  resena,
  anioActual,
}: {
  lang: Locale;
  labels: Labels;
  resena: ResenaExterna;
  anioActual?: number | null;
}) {
  const actual = anioActual !== undefined && resena.anio === anioActual;
  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-card border p-4",
        actual ? "border-primary bg-primary-soft/40" : "border-border bg-surface",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {resena.puntos !== null && (
          <Badge tone="primary" className="text-sm">
            {labels.points(formatNumber(lang, resena.puntos), String(resena.escala_max ?? 100))}
          </Badge>
        )}
        <span className="text-sm text-muted">
          {resena.anio !== null ? labels.vintage(resena.anio) : labels.noVintage}
        </span>
        {actual && <span className="text-xs font-semibold text-primary">{labels.thisVintage}</span>}
      </div>
      <p className="flex flex-col">
        <span className="font-semibold">{resena.medio}</span>
        {resena.autor && <span className="text-sm text-muted">{labels.by(resena.autor)}</span>}
      </p>
      {resena.titulo && <p className="text-sm">{resena.titulo}</p>}
      {resena.extracto && <blockquote className="text-sm italic text-muted">«{resena.extracto}»</blockquote>}
      {resena.fecha && (
        <p className="text-sm text-muted">
          <time dateTime={resena.fecha}>{formatDate(lang, resena.fecha, { dateStyle: "medium" })}</time>
        </p>
      )}
      <a
        href={resena.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={labels.readLabel(resena.medio)}
        className="inline-flex min-h-11 items-center gap-1 self-start text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {labels.read}
        <ExternalIcon className="size-4" />
      </a>
    </li>
  );
}

/** Bloque «Reseñas» de la ficha de vino. No se pinta si el vino no tiene reseñas. */
export function WineReviews({
  lang,
  dict,
  resenas,
  anio,
}: {
  lang: Locale;
  dict: Dictionary;
  resenas: ResenaExterna[];
  /** Añada elegida en la URL (resalta sus reseñas). */
  anio?: number | null;
}) {
  if (resenas.length === 0) return null;
  const labels = dict.catalog.reviews;
  return (
    <section aria-labelledby="reviews-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="reviews-heading" className="text-2xl font-semibold">
          {labels.heading}
        </h2>
        <p className="max-w-prose text-sm text-muted">{labels.intro}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {resenas.map((r) => (
          <ReviewItem key={r.id} lang={lang} labels={labels} resena={r} anioActual={anio} />
        ))}
      </ul>
    </section>
  );
}
