"use client";

import { useActionState } from "react";
import { Button, buttonStyles, Input } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { borrarMiCuenta, type BorrarCuentaState } from "@/lib/personal/cuenta-actions";
import { FormAlert } from "./form-parts";

// Ajustes → Tus datos (RGPD): descargar todo en JSON y borrar la cuenta.
export function AccountData({ lang, labels }: { lang: Locale; labels: Dictionary["settings"]["data"] }) {
  const [state, action, pending] = useActionState<BorrarCuentaState, FormData>(borrarMiCuenta, { status: "idle" });
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="export-title" className="flex flex-col gap-3">
        <h2 id="export-title" className="text-xl font-semibold">
          {labels.title}
        </h2>
        <p className="text-muted">{labels.exportText}</p>
        {/* Enlace normal: el navegador descarga el archivo (Content-Disposition: attachment). */}
        <a href="/api/yo/exportar" download className={buttonStyles({ variant: "secondary", className: "self-start" })}>
          {labels.exportCta}
        </a>
      </section>

      <section aria-labelledby="delete-title" className="flex flex-col gap-3 border-t border-border pt-6">
        <h2 id="delete-title" className="text-xl font-semibold text-danger">
          {labels.deleteTitle}
        </h2>
        <p className="text-muted">{labels.deleteText}</p>
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="lang" value={lang} />
          <Input
            name="confirmacion"
            label={labels.deleteConfirmLabel}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            pattern={labels.deleteWord}
            error={state.error === "confirm" ? labels.errors.confirm : undefined}
          />
          {state.error && state.error !== "confirm" && <FormAlert>{labels.errors[state.error]}</FormAlert>}
          <Button type="submit" variant="danger" loading={pending} className="self-start">
            {pending ? labels.deleting : labels.deleteCta}
          </Button>
        </form>
      </section>
    </div>
  );
}
