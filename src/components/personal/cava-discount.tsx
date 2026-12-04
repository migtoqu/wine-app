"use client";

import { useState, useTransition } from "react";
import { adjustCantidad } from "@/lib/personal/cava-actions";

// «Descontar una botella» de Mi cava desde una cata: resta 1 al lote elegido en
// el servidor (misma añada o el que más tenga). La cifra nueva llega con refresh().
export function CavaDiscount({
  lang,
  loteId,
  total,
  vino,
  labels,
}: {
  lang: string;
  // null si ya no quedan botellas: solo se muestra la cifra.
  loteId: string | null;
  // Botellas de ese vino en Mi cava (todas sus añadas).
  total: number;
  vino: string;
  labels: { inCellar: string; discount: string; discountLabel: string; discounted: string; error: string };
}) {
  const [pending, start] = useTransition();
  const [estado, setEstado] = useState<"idle" | "ok" | "error">("idle");
  const n = String(total);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" aria-busy={pending || undefined}>
      <span className="text-muted" aria-live="polite">
        {(estado === "ok" ? labels.discounted : labels.inCellar).replace("{n}", n)}
      </span>
      {loteId && (
        <button
          type="button"
          disabled={pending}
          aria-label={labels.discountLabel.replace("{vino}", vino)}
          onClick={() =>
            start(async () => {
              const r = await adjustCantidad({ lang, id: loteId, delta: -1 });
              setEstado(r.ok ? "ok" : "error");
            })
          }
          className="inline-flex h-8 items-center rounded-control border border-border-strong bg-surface px-3 font-medium hover:bg-surface-2 disabled:opacity-50"
        >
          {labels.discount}
        </button>
      )}
      {estado === "error" && (
        <span role="alert" className="font-medium text-danger">
          {labels.error}
        </span>
      )}
    </div>
  );
}
