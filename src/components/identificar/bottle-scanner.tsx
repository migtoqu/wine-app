"use client";

import NextLink from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { Worker } from "tesseract.js";
import { CameraIcon } from "@/components/catalog/icons";
import { Badge, Button, buttonStyles } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { localePath, type Locale } from "@/i18n/config";
import { identificarEtiqueta, type IdentificarResultado } from "@/lib/identificar/actions";
import { limpiarTextoOcr, textoBuscable } from "@/lib/identificar/etiqueta";

// Reconocimiento de botellas (primera vía: OCR). La foto se reduce y se pasa a
// grises en el navegador, tesseract.js lee el texto aquí mismo (worker, núcleo
// y modelo de español servidos desde /vendor) y solo el texto va al servidor,
// que lo cruza con el catálogo (identificar_etiqueta).

const TESSERACT = "/vendor/tesseract-7.0.0";
const MAX_SIDE = 1600;

export type BottleScannerLabels = Dictionary["identificar"] & {
  wineTypes: Dictionary["catalog"]["wineTypes"];
};

type Fase =
  | { tipo: "inicio" }
  | { tipo: "modelo"; pct: number }
  | { tipo: "leyendo"; pct: number }
  | { tipo: "buscando" }
  | { tipo: "hecho"; resultado: Extract<IdentificarResultado, { status: "ok" }> }
  | { tipo: "error"; clave: keyof Dictionary["identificar"]["errors"] };

// Foto → canvas reducido, en grises y algo más contrastado: el OCR acierta más
// y trabaja menos. ctx.filter no existe en todos los navegadores; si falta, se
// queda en color, que también vale.
async function prepararImagen(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "grayscale(1) contrast(1.25)";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

function pct(p: number) {
  return Math.max(0, Math.min(100, Math.round(p * 100)));
}

function plantilla(texto: string, valores: Record<string, string | number>) {
  return texto.replace(/\{(\w+)\}/g, (_, k: string) => String(valores[k] ?? ""));
}

export function BottleScanner({ lang, labels }: { lang: Locale; labels: BottleScannerLabels }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Promise<Worker> | null>(null);
  // Qué fase recibe el progreso del logger del worker (cambia de carga a lectura).
  const faseOcrRef = useRef<"modelo" | "leyendo">("modelo");
  const [fase, setFase] = useState<Fase>({ tipo: "inicio" });
  const [preview, setPreview] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [pending, startTransition] = useTransition();
  const ids = { input: useId(), texto: useId(), hint: useId() };

  // Un solo worker por visita; se cierra al salir de la página.
  useEffect(() => {
    return () => {
      const w = workerRef.current;
      workerRef.current = null;
      void w?.then((worker) => worker.terminate()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function obtenerWorker(): Promise<Worker> {
    if (!workerRef.current) {
      const origen = window.location.origin;
      workerRef.current = import("tesseract.js").then(async ({ createWorker, OEM, PSM }) => {
        const worker = await createWorker("spa", OEM.LSTM_ONLY, {
          workerPath: `${origen}${TESSERACT}/worker.min.js`,
          corePath: `${origen}${TESSERACT}/core`,
          langPath: `${origen}${TESSERACT}/lang`,
          logger: (m) => {
            if (faseOcrRef.current === "leyendo") {
              if (m.status === "recognizing text") setFase({ tipo: "leyendo", pct: pct(m.progress) });
            } else {
              setFase({ tipo: "modelo", pct: pct(m.progress) });
            }
          },
        });
        // Etiquetas: texto suelto en varias zonas, no párrafos.
        await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
        return worker;
      });
      // Si falla la carga, se podrá reintentar con otra foto.
      workerRef.current.catch(() => {
        workerRef.current = null;
      });
    }
    return workerRef.current;
  }

  function buscar(textoLeido: string) {
    setFase({ tipo: "buscando" });
    startTransition(async () => {
      try {
        const r = await identificarEtiqueta(textoLeido);
        setFase(r.status === "ok" ? { tipo: "hecho", resultado: r } : { tipo: "error", clave: r.message });
      } catch {
        setFase({ tipo: "error", clave: "generic" });
      }
    });
  }

  async function onFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;

    let canvas: HTMLCanvasElement;
    try {
      canvas = await prepararImagen(file);
    } catch {
      setFase({ tipo: "error", clave: "image" });
      return;
    }
    setPreview(URL.createObjectURL(file));
    setTexto("");

    let worker: Worker;
    try {
      faseOcrRef.current = "modelo";
      setFase({ tipo: "modelo", pct: 0 });
      worker = await obtenerWorker();
    } catch {
      setFase({ tipo: "error", clave: "ocr" });
      return;
    }

    let leido: string;
    try {
      faseOcrRef.current = "leyendo";
      setFase({ tipo: "leyendo", pct: 0 });
      const { data } = await worker.recognize(canvas);
      leido = limpiarTextoOcr(data.text);
    } catch {
      setFase({ tipo: "error", clave: "ocr" });
      return;
    }
    setTexto(leido);
    if (!textoBuscable(leido)) {
      setFase({ tipo: "error", clave: "empty" });
      return;
    }
    buscar(leido);
  }

  const ocupado = fase.tipo === "modelo" || fase.tipo === "leyendo" || fase.tipo === "buscando" || pending;
  const estado =
    fase.tipo === "modelo"
      ? plantilla(labels.loadingModel, { pct: fase.pct })
      : fase.tipo === "leyendo"
        ? plantilla(labels.reading, { pct: fase.pct })
        : fase.tipo === "buscando"
          ? labels.searching
          : null;
  const primeraLinea = texto.split("\n").find((l) => l.trim().length >= 3)?.trim() ?? "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          ref={inputRef}
          id={ids.input}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={onFoto}
          disabled={ocupado}
          aria-describedby={ids.hint}
        />
        <Button size="lg" onClick={() => inputRef.current?.click()} disabled={ocupado}>
          <CameraIcon className="size-5" />
          {preview ? labels.retake : labels.take}
        </Button>
        <p id={ids.hint} className="text-sm text-muted">
          {labels.tips}
        </p>
      </div>

      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        {preview && (
          // URL local (blob:): <img> nativo.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt={labels.preview}
            className="max-h-72 w-auto self-start rounded-card border border-border object-contain"
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <p role="status" aria-live="polite" className="text-sm text-muted empty:hidden">
            {estado}
          </p>
          {fase.tipo === "error" && (
            <p role="alert" className="text-sm font-medium text-danger">
              {labels.errors[fase.clave]}
            </p>
          )}

          {texto !== "" && (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (textoBuscable(texto)) buscar(texto);
              }}
            >
              <label htmlFor={ids.texto} className="text-sm font-medium">
                {labels.textLabel}
              </label>
              <textarea
                id={ids.texto}
                value={texto}
                onChange={(e) => setTexto(e.currentTarget.value)}
                rows={4}
                maxLength={2000}
                aria-describedby={`${ids.texto}-hint`}
                className="w-full resize-y rounded-control border border-border-strong bg-surface px-3 py-2 text-base text-fg"
              />
              <p id={`${ids.texto}-hint`} className="text-xs text-muted">
                {labels.textHint}
              </p>
              <Button
                type="submit"
                variant="secondary"
                className="self-start"
                disabled={ocupado || !textoBuscable(texto)}
              >
                {labels.searchAgain}
              </Button>
            </form>
          )}
        </div>
      </div>

      {fase.tipo === "hecho" && (
        <Resultados lang={lang} labels={labels} resultado={fase.resultado} consulta={primeraLinea} />
      )}
    </div>
  );
}

function Resultados({
  lang,
  labels,
  resultado,
  consulta,
}: {
  lang: Locale;
  labels: BottleScannerLabels;
  resultado: Extract<IdentificarResultado, { status: "ok" }>;
  consulta: string;
}) {
  const { coincidencias, anada } = resultado;
  const buscarHref = `${localePath(lang, "/buscar")}${consulta ? `?${new URLSearchParams({ q: consulta })}` : ""}`;

  if (coincidencias.length === 0) {
    return (
      <section aria-labelledby="identificar-ninguno" className="flex flex-col gap-3 rounded-card border border-border p-5">
        <h2 id="identificar-ninguno" className="text-lg font-semibold">
          {labels.noneTitle}
        </h2>
        <p className="text-muted">{labels.noneText}</p>
        <div className="flex flex-wrap gap-3">
          <NextLink href={buscarHref} className={buttonStyles({ variant: "secondary", size: "sm" })}>
            {labels.searchCatalog}
          </NextLink>
          <NextLink
            href={`${localePath(lang, "/sugerir")}?tipo=vino_nuevo`}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            {labels.suggest}
          </NextLink>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="identificar-resultados" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="identificar-resultados" className="text-xl font-semibold">
          {labels.resultsTitle}
        </h2>
        <p className="text-sm text-muted">
          {labels.resultsHint}
          {anada !== null && <> · {plantilla(labels.vintage, { anio: anada })}</>}
        </p>
      </div>
      <ol className="flex flex-col divide-y divide-border rounded-card border border-border">
        {coincidencias.map((c) => (
          <li key={c.vinoSlug} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <NextLink
                href={localePath(lang, `/vino/${c.vinoSlug}`)}
                className="font-semibold text-fg underline-offset-4 hover:underline"
              >
                {c.vinoNombre}
              </NextLink>
              <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <span>{c.bodegaNombre}</span>
                <span aria-hidden>·</span>
                <span>{labels.wineTypes[c.tipo]}</span>
                {c.bodegaReconocida && <Badge tone="success">{labels.wineryMatch}</Badge>}
              </span>
            </div>
            <div className="flex shrink-0 gap-2">
              <NextLink
                href={localePath(lang, `/vino/${c.vinoSlug}`)}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {labels.viewWine}
              </NextLink>
              <NextLink
                href={`${localePath(lang, "/yo/cava/nueva")}?${new URLSearchParams({ vino: c.vinoSlug })}`}
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                {labels.addToCellar}
              </NextLink>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm">
        <NextLink href={buscarHref} className="text-primary underline-offset-4 hover:underline">
          {labels.searchCatalog}
        </NextLink>
      </p>
    </section>
  );
}
