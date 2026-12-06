"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/form-parts";
import { Button, Input } from "@/components/ui";
import type { Locale } from "@/i18n/config";
import {
  SUGERENCIA_NOMBRE_MAX,
  SUGERENCIA_TEXTO_MAX,
  type CampoSugerencia,
  type TipoSugerencia,
} from "@/lib/personal/sugerencias";
import { crearSugerencia, type SugerenciaFormState } from "@/lib/personal/sugerencias-actions";

// Formulario de sugerencia (Client Component). Recibe solo textos planos.
export type SugerenciaFormLabels = {
  campo: string;
  campoPlaceholder: string;
  campos: Record<CampoSugerencia, string>;
  nombreVino: string;
  nombreBodega: string;
  bodegaDelVino: string;
  url: string;
  urlHint: string;
  texto: string;
  textoHint: Record<TipoSugerencia, string>;
  send: string;
  errors: { required: string; tooLong: string; invalid: string; invalidUrl: string; generic: string; limit: string };
};

const textareaClass =
  "w-full resize-y rounded-control border border-border-strong bg-surface px-3 py-2 text-base text-fg aria-invalid:border-danger";
const selectClass =
  "h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-base text-fg aria-invalid:border-danger";

export function SugerenciaForm({
  lang,
  tipo,
  entidad,
  campos,
  labels,
}: {
  lang: Locale;
  tipo: TipoSugerencia;
  // Ficha que se corrige (solo en correcciones).
  entidad?: { tipo: "vino" | "bodega"; slug: string };
  campos?: readonly CampoSugerencia[];
  labels: SugerenciaFormLabels;
}) {
  const [state, action, pending] = useActionState<SugerenciaFormState, FormData>(crearSugerencia, {
    status: "idle",
  });
  const err = (field: keyof NonNullable<SugerenciaFormState["errors"]>) => {
    const key = state.errors?.[field];
    if (!key) return undefined;
    if (field === "url" && key === "invalid") return labels.errors.invalidUrl;
    return labels.errors[key];
  };
  const campoError = err("campo");
  const textoError = err("texto");
  const v = state.values ?? {};

  return (
    // key: tras un error se remonta con lo que había escrito (React vacía el formulario).
    <form key={state.seq ?? 0} action={action} className="flex max-w-xl flex-col gap-4">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="tipo" value={tipo} />
      {entidad && <input type="hidden" name={entidad.tipo} value={entidad.slug} />}

      {tipo === "correccion" && campos && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sugerencia-campo" className="text-sm font-medium">
            {labels.campo}
          </label>
          <select
            id="sugerencia-campo"
            name="campo"
            required
            defaultValue={v.campo ?? ""}
            aria-invalid={campoError ? true : undefined}
            aria-describedby={campoError ? "sugerencia-campo-error" : undefined}
            className={selectClass}
          >
            <option value="" disabled>
              {labels.campoPlaceholder}
            </option>
            {campos.map((c) => (
              <option key={c} value={c}>
                {labels.campos[c]}
              </option>
            ))}
          </select>
          {campoError && (
            <p id="sugerencia-campo-error" className="text-sm font-medium text-danger">
              {campoError}
            </p>
          )}
        </div>
      )}

      {tipo !== "correccion" && (
        <Input
          name="nombre"
          label={tipo === "vino_nuevo" ? labels.nombreVino : labels.nombreBodega}
          defaultValue={v.nombre}
          maxLength={SUGERENCIA_NOMBRE_MAX}
          required
          error={err("nombre")}
        />
      )}
      {tipo === "vino_nuevo" && (
        <Input
          name="bodega_nombre"
          label={labels.bodegaDelVino}
          defaultValue={v.bodega_nombre}
          maxLength={SUGERENCIA_NOMBRE_MAX}
          required
          error={err("bodega_nombre")}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="sugerencia-texto" className="text-sm font-medium">
          {labels.texto}
        </label>
        <p id="sugerencia-texto-hint" className="text-sm text-muted">
          {labels.textoHint[tipo]}
        </p>
        <textarea
          id="sugerencia-texto"
          name="texto"
          rows={5}
          required
          defaultValue={v.texto}
          maxLength={SUGERENCIA_TEXTO_MAX}
          aria-invalid={textoError ? true : undefined}
          aria-describedby={textoError ? "sugerencia-texto-hint sugerencia-texto-error" : "sugerencia-texto-hint"}
          className={textareaClass}
        />
        {textoError && (
          <p id="sugerencia-texto-error" className="text-sm font-medium text-danger">
            {textoError}
          </p>
        )}
      </div>

      <Input
        name="url"
        type="text"
        inputMode="url"
        autoComplete="url"
        label={labels.url}
        defaultValue={v.url}
        hint={labels.urlHint}
        error={err("url")}
      />

      {state.message && <FormAlert>{labels.errors[state.message]}</FormAlert>}
      <Button type="submit" loading={pending} className="self-start">
        {labels.send}
      </Button>
    </form>
  );
}
