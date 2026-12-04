"use client";

import { useOptimistic, useState, useTransition } from "react";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { setRating } from "@/lib/personal/actions";

// Valoración 1–5 del usuario (optimista) y media de la comunidad.
// Pulsar la estrella ya marcada quita la valoración. Textos como plantillas ({n},
// {media}, {num}): un Client Component no puede recibir funciones del diccionario.

type Labels = Dictionary["catalog"]["rating"];

export function RatingInput({
  lang,
  vinoId,
  initial,
  labels,
}: {
  lang: Locale;
  vinoId: string;
  initial: { mia: number | null; media: number | null; num: number };
  labels: Labels;
}) {
  const [server, setServer] = useState(initial);
  const [mia, setMia] = useOptimistic(server.mia, (_c, next: number | null) => next);
  const [pending, startTransition] = useTransition();
  const [hover, setHover] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = hover ?? mia ?? 0;

  const choose = (n: number) =>
    startTransition(async () => {
      setFailed(false);
      const next = n === mia ? null : n;
      setMia(next);
      const r = await setRating({ lang, vinoId, puntuacion: next });
      if (r.ok) setServer({ mia: next, media: r.media, num: r.num });
      else setFailed(true);
    });

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div role="group" aria-label={labels.yours} aria-busy={pending || undefined} className="flex items-center gap-2">
          <span className="text-sm font-semibold">{labels.yours}</span>
          <span className="flex" onMouseLeave={() => setHover(null)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={mia === n}
                aria-label={mia === n ? `${labels.star.replace("{n}", String(n))} · ${labels.clear}` : labels.star.replace("{n}", String(n))}
                title={mia === n ? labels.clear : labels.star.replace("{n}", String(n))}
                onMouseEnter={() => setHover(n)}
                onFocus={() => setHover(n)}
                onBlur={() => setHover(null)}
                onClick={() => choose(n)}
                className={cn(
                  "grid size-9 place-items-center rounded-full text-2xl leading-none transition-colors hover:bg-surface-2",
                  n <= shown ? "text-accent-soft-fg" : "text-border-strong",
                )}
              >
                <span aria-hidden="true">★</span>
              </button>
            ))}
          </span>
        </div>
        <p className="text-sm text-muted">
          <span className="font-medium">{labels.community}:</span>{" "}
          {server.media !== null && server.num > 0
            ? (server.num === 1 ? labels.communityOne : labels.communityMany)
                .replace("{media}", formatNumber(lang, server.media, { minimumFractionDigits: 1, maximumFractionDigits: 1 }))
                .replace("{num}", formatNumber(lang, server.num))
            : labels.none}
        </p>
      </div>
      {failed && (
        <p role="alert" className="text-xs font-medium text-danger">
          {labels.error}
        </p>
      )}
    </div>
  );
}
