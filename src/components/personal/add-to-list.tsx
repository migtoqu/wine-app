"use client";

import NextLink from "next/link";
import { useId, useState, useTransition } from "react";
import { Button, buttonStyles } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { LISTA_NOMBRE_MAX } from "@/lib/personal/listas";
import { createListaConVino, setVinoEnLista } from "@/lib/personal/listas-actions";

// «Añadir a lista» en la ficha del vino: casillas con las listas del usuario
// (marcar/desmarcar guarda al momento) y un campo para crear una lista nueva con
// el vino ya dentro.

type Lista = { id: string; nombre: string; contiene: boolean };

export function AddToList({
  lang,
  vinoId,
  initial,
  manageHref,
  labels,
}: {
  lang: Locale;
  vinoId: string;
  initial: Lista[];
  manageHref: string;
  labels: {
    button: string;
    title: string;
    none: string;
    newPlaceholder: string;
    create: string;
    close: string;
    manage: string;
    error: string;
  };
}) {
  const [open, setOpen] = useState(false);
  const [listas, setListas] = useState(initial);
  const [nombre, setNombre] = useState("");
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const panelId = useId();
  const enAlguna = listas.some((l) => l.contiene);

  const toggle = (lista: Lista) =>
    start(async () => {
      setFailed(false);
      const next = !lista.contiene;
      setListas((ls) => ls.map((l) => (l.id === lista.id ? { ...l, contiene: next } : l)));
      const r = await setVinoEnLista({ lang, listaId: lista.id, vinoId, enLista: next });
      if (!r.ok) {
        setFailed(true);
        setListas((ls) => ls.map((l) => (l.id === lista.id ? { ...l, contiene: !next } : l)));
      }
    });

  const crear = () =>
    start(async () => {
      setFailed(false);
      const r = await createListaConVino({ lang, nombre, vinoId });
      if (r.ok) {
        setListas((ls) => [{ id: r.id, nombre: nombre.trim().replace(/\s+/g, " "), contiene: true }, ...ls]);
        setNombre("");
      } else setFailed(true);
    });

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={buttonStyles({ variant: "secondary", size: "sm", className: "self-start" })}
      >
        <span aria-hidden="true" className={cn(enAlguna && "text-primary")}>
          ☰
        </span>
        {labels.button}
      </button>
      {open && (
        <div
          id={panelId}
          className="flex w-full max-w-sm flex-col gap-3 rounded-card border border-border bg-surface p-4"
          aria-busy={pending || undefined}
        >
          <p className="font-semibold">{labels.title}</p>
          {listas.length === 0 ? (
            <p className="text-sm text-muted">{labels.none}</p>
          ) : (
            <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto">
              {listas.map((l) => (
                <li key={l.id}>
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-control px-1 hover:bg-surface-2">
                    <input
                      type="checkbox"
                      checked={l.contiene}
                      onChange={() => toggle(l)}
                      className="size-4 accent-[var(--color-primary)]"
                    />
                    <span className="truncate">{l.nombre}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (nombre.trim()) crear();
            }}
          >
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={LISTA_NOMBRE_MAX}
              placeholder={labels.newPlaceholder}
              aria-label={labels.newPlaceholder}
              className="h-9 min-w-0 flex-1 rounded-control border border-border-strong bg-surface px-3 text-base sm:text-sm"
            />
            <Button type="submit" size="sm" disabled={!nombre.trim() || pending}>
              {labels.create}
            </Button>
          </form>
          {failed && (
            <p role="alert" className="text-sm font-medium text-danger">
              {labels.error}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <NextLink href={manageHref} className="text-sm font-medium text-primary underline underline-offset-4">
              {labels.manage}
            </NextLink>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {labels.close}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
