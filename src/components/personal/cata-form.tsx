"use client";

import NextLink from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { FormAlert } from "@/components/auth/form-parts";
import { Button, buttonStyles, Input } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import type { CataErrorKey, CataFormLabels } from "@/lib/personal/catas";
import { saveCata, type CataFormState } from "@/lib/personal/catas-actions";
import { CavaPhotoField } from "./cava-photo-field";
import { CatalogPicker } from "./catalog-picker";

// Alta y edición de una cata: fecha, lugar, bodegas que participan y vinos con
// comentario y valoración opcional. Las listas se envían como JSON en campos
// ocultos (`bodegas`, `vinos`) y el servidor las valida (validateCata).

export type CataFormBodega = { bodega_id: string | null; nombre: string };
export type CataFormVino = {
  vino_id: string | null;
  bodega_id: string | null;
  nombre: string;
  bodega_nombre: string | null;
  anio: number | null;
  comentario: string | null;
  valoracion: number | null;
};

export type CataFormValues = {
  id?: string;
  fecha: string;
  titulo: string | null;
  lugar: string | null;
  notas: string | null;
  foto_url?: string | null;
  bodegas: CataFormBodega[];
  vinos: CataFormVino[];
};

type Keyed<T> = T & { key: number };

const initialState: CataFormState = { status: "idle" };
const textarea =
  "w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-base text-fg placeholder:text-muted aria-invalid:border-danger";

const vacioVino = (): CataFormVino => ({
  vino_id: null,
  bodega_id: null,
  nombre: "",
  bodega_nombre: null,
  anio: null,
  comentario: null,
  valoracion: null,
});

export function CataForm({ lang, labels, values }: { lang: Locale; labels: CataFormLabels; values: CataFormValues }) {
  const [state, action, pending] = useActionState(saveCata, initialState);
  const nextKey = useRef(1000);
  const key = () => nextKey.current++;

  const [bodegas, setBodegas] = useState<Keyed<CataFormBodega>[]>(() =>
    (values.bodegas.length ? values.bodegas : [{ bodega_id: null, nombre: "" }]).map((b, i) => ({ ...b, key: i })),
  );
  const [vinos, setVinos] = useState<Keyed<CataFormVino>[]>(() =>
    (values.vinos.length ? values.vinos : [vacioVino()]).map((v, i) => ({ ...v, key: i })),
  );

  const errors = state.errors ?? {};
  const err = (k?: CataErrorKey) => (k ? labels.errors[k] : undefined);
  const f = labels.fields;

  const setBodega = (k: number, patch: Partial<CataFormBodega>) =>
    setBodegas((list) => list.map((b) => (b.key === k ? { ...b, ...patch } : b)));
  const setVino = (k: number, patch: Partial<CataFormVino>) =>
    setVinos((list) => list.map((v) => (v.key === k ? { ...v, ...patch } : v)));

  const cancelHref = localePath(lang, values.id ? `/yo/catas/${values.id}` : "/yo/catas");

  return (
    <form action={action} className="flex flex-col gap-8" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input
        type="hidden"
        name="bodegas"
        value={JSON.stringify(bodegas.map(({ bodega_id, nombre }) => ({ bodega_id, nombre })))}
      />
      <input type="hidden" name="vinos" value={JSON.stringify(
          vinos.map(({ vino_id, bodega_id, nombre, bodega_nombre, anio, comentario, valoracion }) => ({
            vino_id, bodega_id, nombre, bodega_nombre, anio, comentario, valoracion,
          })),
        )} />

      {state.message && <FormAlert>{labels.errors[state.message]}</FormAlert>}

      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Input
            label={f.fecha}
            name="fecha"
            type="date"
            required
            defaultValue={values.fecha}
            error={err(errors.fecha)}
          />
          <Input
            label={f.lugar}
            name="lugar"
            placeholder={f.lugarPlaceholder}
            maxLength={200}
            defaultValue={values.lugar ?? ""}
            error={err(errors.lugar)}
          />
        </div>
        <Input
          label={f.titulo}
          name="titulo"
          placeholder={f.tituloPlaceholder}
          maxLength={120}
          defaultValue={values.titulo ?? ""}
          error={err(errors.titulo)}
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-lg font-semibold">{f.bodegas}</legend>
        {bodegas.map((b, i) => (
          <div key={b.key} className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <CatalogPicker
                entidad="bodega"
                name={`bodega_texto_${b.key}`}
                label={`${f.bodega} ${i + 1}`}
                placeholder={labels.picker.bodegaPlaceholder}
                defaultValue={b.nombre}
                linked={Boolean(b.bodega_id)}
                labels={labels.picker}
                onPick={(item) => setBodega(b.key, { bodega_id: item.id, nombre: item.nombre })}
                onType={(text) => setBodega(b.key, { bodega_id: null, nombre: text })}
              />
            </div>
            <RemoveButton
              label={f.remove}
              onClick={() => setBodegas((list) => list.filter((x) => x.key !== b.key))}
              className={b.bodega_id ? "mb-7" : undefined}
            />
          </div>
        ))}
        {errors.bodegas && <p className="text-sm font-medium text-danger">{err(errors.bodegas)}</p>}
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setBodegas((list) => [...list, { bodega_id: null, nombre: "", key: key() }])}
          >
            + {f.addBodega}
          </Button>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">{f.vinos}</legend>
        {vinos.map((v, i) => (
          <VinoRow
            key={v.key}
            index={i}
            labels={labels}
            vino={v}
            errors={errors.vinoRows?.[i]}
            onChange={(patch) => setVino(v.key, patch)}
            onRemove={() => setVinos((list) => list.filter((x) => x.key !== v.key))}
          />
        ))}
        {errors.vinos && <p className="text-sm font-medium text-danger">{err(errors.vinos)}</p>}
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setVinos((list) => [...list, { ...vacioVino(), key: key() }])}
          >
            + {f.addVino}
          </Button>
        </div>
      </fieldset>

      <NotasField label={f.notas} placeholder={f.notasPlaceholder} defaultValue={values.notas} error={err(errors.notas)} />

      <CavaPhotoField
        labels={labels.photo}
        initialUrl={values.foto_url ?? null}
        error={state.message === "photo" ? labels.errors.photo : undefined}
        icon="foto"
      />

      {/* Guardar siempre a mano del pulgar; respeta la barra de inicio del móvil. */}
      <div className="sticky bottom-[var(--nav-offset,0px)] z-30 -mx-4 flex gap-3 border-t border-border bg-bg/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <Button type="submit" size="lg" loading={pending} className="flex-1 sm:flex-none">
          {labels.save}
        </Button>
        <NextLink href={cancelHref} className={buttonStyles({ variant: "ghost", size: "lg" })}>
          {labels.cancel}
        </NextLink>
      </div>
    </form>
  );
}

function VinoRow({
  index,
  labels,
  vino,
  errors,
  onChange,
  onRemove,
}: {
  index: number;
  labels: CataFormLabels;
  vino: Keyed<CataFormVino>;
  errors?: Partial<Record<"nombre" | "anio" | "comentario" | "bodega_nombre", CataErrorKey>>;
  onChange: (patch: Partial<CataFormVino>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const f = labels.fields;
  const err = (k?: CataErrorKey) => (k ? labels.errors[k] : undefined);

  return (
    <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-muted">
          {f.vino} {index + 1}
        </p>
        <RemoveButton label={f.remove} onClick={onRemove} />
      </div>
      <CatalogPicker
        entidad="vino"
        name={`vino_texto_${vino.key}`}
        label={f.vino}
        placeholder={f.vinoPlaceholder}
        defaultValue={vino.nombre}
        linked={Boolean(vino.vino_id)}
        labels={labels.picker}
        error={err(errors?.nombre)}
        onPick={(item) =>
          onChange({ vino_id: item.id, nombre: item.nombre, bodega_nombre: item.subtitulo, bodega_id: null })
        }
        onType={(text) => onChange({ vino_id: null, nombre: text })}
      />
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        {vino.vino_id ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{f.bodegaVino}</span>
            <p className="flex h-11 items-center text-base text-muted">{vino.bodega_nombre ?? "—"}</p>
          </div>
        ) : (
          <Input
            label={f.bodegaVino}
            maxLength={200}
            value={vino.bodega_nombre ?? ""}
            onChange={(e) => onChange({ bodega_nombre: e.target.value })}
            error={err(errors?.bodega_nombre)}
          />
        )}
        <Input
          label={f.anio}
          inputMode="numeric"
          placeholder="2020"
          maxLength={4}
          value={vino.anio === null ? "" : String(vino.anio)}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, "").slice(0, 4);
            onChange({ anio: d === "" ? null : Number(d) });
          }}
          error={err(errors?.anio)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-comentario`} className="text-sm font-medium">
          {f.comentario}
        </label>
        <textarea
          id={`${id}-comentario`}
          rows={3}
          maxLength={2000}
          placeholder={f.comentarioPlaceholder}
          value={vino.comentario ?? ""}
          onChange={(e) => onChange({ comentario: e.target.value })}
          aria-invalid={errors?.comentario ? true : undefined}
          className={textarea}
        />
        {errors?.comentario && <p className="text-sm font-medium text-danger">{err(errors.comentario)}</p>}
      </div>
      <Stars
        labels={labels.rating}
        value={vino.valoracion}
        onChange={(valoracion) => onChange({ valoracion })}
      />
    </div>
  );
}

// Valoración de 1 a 5 con radios nativos (teclado: flechas). Pulsar la
// estrella elegida otra vez la quita.
function Stars({
  labels,
  value,
  onChange,
}: {
  labels: CataFormLabels["rating"];
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-sm font-medium">{labels.label}</legend>
      <div className="flex flex-wrap items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            title={labels.stars[n - 1]}
            className={cn(
              "flex size-11 cursor-pointer items-center justify-center rounded-control text-3xl leading-none",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              value !== null && n <= value ? "text-accent-soft-fg" : "text-border-strong",
            )}
          >
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              onClick={() => value === n && onChange(null)}
              className="sr-only"
              aria-label={labels.stars[n - 1]}
            />
            <span aria-hidden="true">★</span>
          </label>
        ))}
        {value !== null && (
          <button type="button" onClick={() => onChange(null)} className="ml-2 text-sm text-muted underline">
            {labels.none}
          </button>
        )}
      </div>
    </fieldset>
  );
}

function NotasField({
  label,
  placeholder,
  defaultValue,
  error,
}: {
  label: string;
  placeholder: string;
  defaultValue: string | null;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-lg font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        name="notas"
        rows={4}
        maxLength={5000}
        placeholder={placeholder}
        defaultValue={defaultValue ?? ""}
        aria-invalid={error ? true : undefined}
        className={textarea}
      />
      {error && <p className="text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}

function RemoveButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-control text-xl text-muted hover:bg-surface-2 hover:text-fg",
        className,
      )}
    >
      ×
    </button>
  );
}
