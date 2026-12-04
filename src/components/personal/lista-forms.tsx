"use client";

import { useActionState, useState, useTransition } from "react";
import { CopyField } from "@/components/admin/copy-field";
import { FormAlert } from "@/components/auth/form-parts";
import { Button, Input } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import { LISTA_DESCRIPCION_MAX, LISTA_NOMBRE_MAX } from "@/lib/personal/listas";
import { createLista, shareLista, updateLista, type ListaFormState } from "@/lib/personal/listas-actions";

// Formularios de las listas (Client Components). Reciben solo textos planos.
export type ListaFormLabels = {
  nombre: string;
  nombrePlaceholder: string;
  descripcion: string;
  create: string;
  save: string;
  saved: string;
  errors: { required: string; tooLong: string; generic: string };
};

function errorOf(labels: ListaFormLabels, state: ListaFormState, field: "nombre" | "descripcion") {
  const key = state.errors?.[field];
  return key ? labels.errors[key] : undefined;
}

export function NuevaListaForm({ lang, labels }: { lang: Locale; labels: ListaFormLabels }) {
  const [state, action, pending] = useActionState<ListaFormState, FormData>(createLista, { status: "idle" });
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <input type="hidden" name="lang" value={lang} />
      <div className="flex-1">
        <Input
          name="nombre"
          label={labels.nombre}
          placeholder={labels.nombrePlaceholder}
          maxLength={LISTA_NOMBRE_MAX}
          required
          error={errorOf(labels, state, "nombre")}
        />
      </div>
      <Button type="submit" loading={pending}>
        {labels.create}
      </Button>
      {state.message && <FormAlert>{labels.errors.generic}</FormAlert>}
    </form>
  );
}

export function EditarListaForm({
  lang,
  id,
  nombre,
  descripcion,
  labels,
}: {
  lang: Locale;
  id: string;
  nombre: string;
  descripcion: string | null;
  labels: ListaFormLabels;
}) {
  const [state, action, pending] = useActionState<ListaFormState, FormData>(updateLista, { status: "idle" });
  const descError = errorOf(labels, state, "descripcion");
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="id" value={id} />
      <Input
        name="nombre"
        label={labels.nombre}
        defaultValue={nombre}
        maxLength={LISTA_NOMBRE_MAX}
        required
        error={errorOf(labels, state, "nombre")}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`desc-${id}`} className="text-sm font-medium">
          {labels.descripcion}
        </label>
        <textarea
          id={`desc-${id}`}
          name="descripcion"
          rows={3}
          maxLength={LISTA_DESCRIPCION_MAX}
          defaultValue={descripcion ?? ""}
          aria-invalid={descError ? true : undefined}
          className="w-full resize-y rounded-control border border-border-strong bg-surface px-3 py-2 text-base text-fg aria-invalid:border-danger"
        />
        {descError && <p className="text-sm font-medium text-danger">{descError}</p>}
      </div>
      {state.status === "saved" && !pending && <FormAlert tone="success">{labels.saved}</FormAlert>}
      {state.message && <FormAlert>{labels.errors.generic}</FormAlert>}
      <Button type="submit" size="sm" variant="secondary" loading={pending} className="self-start">
        {labels.save}
      </Button>
    </form>
  );
}

export function CompartirLista({
  lang,
  id,
  url,
  labels,
}: {
  lang: Locale;
  id: string;
  // Enlace completo si está compartida; null si no.
  url: string | null;
  labels: { off: string; on: string; enable: string; disable: string; link: string; copy: string; copied: string; error: string };
}) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const toggle = (compartir: boolean) =>
    start(async () => {
      setFailed(false);
      const r = await shareLista({ lang, id, compartir });
      if (!r.ok) setFailed(true);
    });
  return (
    <div className="flex flex-col gap-3" aria-busy={pending || undefined}>
      <p className="text-sm text-muted">{url ? labels.on : labels.off}</p>
      {url && <CopyField label={labels.link} value={url} copyLabel={labels.copy} copiedLabel={labels.copied} />}
      <Button
        size="sm"
        variant={url ? "ghost" : "secondary"}
        loading={pending}
        onClick={() => toggle(!url)}
        className="self-start"
      >
        {url ? labels.disable : labels.enable}
      </Button>
      {failed && (
        <p role="alert" className="text-sm font-medium text-danger">
          {labels.error}
        </p>
      )}
    </div>
  );
}
