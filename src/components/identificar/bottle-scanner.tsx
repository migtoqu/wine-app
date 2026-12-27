"use client";

import NextLink from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CatalogImage } from "@/components/catalog/catalog-image";
import { CameraIcon, CloseIcon, ImageIcon, TorchIcon } from "@/components/catalog/icons";
import { Badge, buttonStyles } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { localePath, type Locale } from "@/i18n/config";
import { identificarEtiqueta, type Coincidencia, type IdentificarResultado } from "@/lib/identificar/actions";
import { limpiarTextoOcr, textoBuscable } from "@/lib/identificar/etiqueta";
import type { Motor } from "@/lib/identificar/motor";
import { cn } from "@/lib/cn";

// Escáner de botellas. La cámara se abre dentro de la app (getUserMedia, la
// trasera) con un recuadro donde encajar la etiqueta; al disparar se toman
// varias fotos seguidas, recortadas a ese recuadro, y aquí mismo trabajan dos
// algoritmos a la vez, cada uno en su hilo (motor.ts): uno lee el texto en
// varias pasadas (PaddleOCR, lector.ts) y otro calcula la «huella» de imagen
// (SigLIP, imagen.ts). El servidor busca por las dos vías y suma lo que dice
// cada una. Las fotos no salen del móvil, y el texto leído no se enseña: el
// usuario solo ve las botellas candidatas.
//
// Respaldo: subir una foto de la galería y, si no hay permiso o no hay cámara,
// la cámara nativa del móvil (<input capture>).

// Lado mayor de la foto con la que trabajan los algoritmos: con detalle de
// sobra para ampliar la letra pequeña y sin agotar la memoria del móvil.
const MAX_SIDE = 2600;
// Fotos por disparo y tiempo entre ellas: con el pulso, los brillos del dorado
// cambian de sitio y lo que no se lee en una se lee en otra.
const RAFAGA = 3;
const ENTRE_FOTOS = 220;
// Margen alrededor del recuadro al recortar, para no cortar letras del borde.
const MARGEN = 0.06;
const STORAGE_KEY = "identificar:ultimo";
const STORAGE_TTL = 30 * 60 * 1000;

export type BottleScannerLabels = Dictionary["identificar"] & {
  wineTypes: Dictionary["catalog"]["wineTypes"];
  placeholderAlt: Record<Coincidencia["tipo"], string>;
};

type ErrorClave = keyof Dictionary["identificar"]["errors"];
type Resultado = Extract<IdentificarResultado, { status: "ok" }>;

type Escena =
  | { modo: "cerrada" }
  | { modo: "vivo"; camara: "abriendo" | "lista" }
  | { modo: "procesando"; foto: string; paso: "modelo" | "leyendo" | "buscando"; pct: number }
  | { modo: "fallo"; foto: string; clave: ErrorClave };

type Pagina =
  | { tipo: "inicio"; aviso: "denegada" | "no-disponible" | null }
  | { tipo: "resultados"; foto: string; resultado: Resultado };

function pct(p: number) {
  return Math.max(0, Math.min(100, Math.round(p * 100)));
}

function plantilla(texto: string, valores: Record<string, string | number>) {
  return texto.replace(/\{(\w+)\}/g, (_, k: string) => String(valores[k] ?? ""));
}

type Zona = { x: number; y: number; w: number; h: number };

// Fuente (vídeo o foto) → la zona pedida, en color y con el lado mayor como
// mucho de `lado` (no se amplía: eso lo hace cada algoritmo).
function dibujar(fuente: CanvasImageSource, r: Zona, lado: number): HTMLCanvasElement {
  const escala = Math.min(1, lado / Math.max(r.w, r.h));
  const c = document.createElement("canvas");
  c.width = Math.round(r.w * escala);
  c.height = Math.round(r.h * escala);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fuente, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return c;
}

const miniatura = (fuente: CanvasImageSource, r: Zona) => dibujar(fuente, r, 640).toDataURL("image/jpeg", 0.8);
const recorte = (fuente: CanvasImageSource, r: Zona) => createImageBitmap(dibujar(fuente, r, MAX_SIDE));
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// Qué parte del vídeo (en píxeles del sensor) queda dentro del recuadro. El
// vídeo se ve con object-fit: cover, así que hay que deshacer el escalado y el
// recorte del navegador.
function rectanguloDelMarco(video: HTMLVideoElement, marco: HTMLElement) {
  const vr = video.getBoundingClientRect();
  const fr = marco.getBoundingClientRect();
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const s = Math.max(vr.width / vw, vr.height / vh);
  const offX = vr.left + (vr.width - vw * s) / 2;
  const offY = vr.top + (vr.height - vh * s) / 2;
  const mx = fr.width * MARGEN;
  const my = fr.height * MARGEN;
  const x = Math.max(0, (fr.left - mx - offX) / s);
  const y = Math.max(0, (fr.top - my - offY) / s);
  const w = Math.min(vw - x, (fr.width + 2 * mx) / s);
  const h = Math.min(vh - y, (fr.height + 2 * my) / s);
  return { x, y, w, h };
}

type Modelos = { lector: Motor<"texto"> | null; imagen: Motor<"imagen"> | null };
// Parte del progreso de carga que corresponde al lector de texto (por tamaño).
const PESO_LECTOR = 0.2;

type Guardado = { t: number; foto: string; resultado: Resultado };

function leerGuardado(): Guardado | null {
  try {
    const g = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as Guardado | null;
    return g && Date.now() - g.t < STORAGE_TTL ? g : null;
  } catch {
    return null;
  }
}

function guardar(g: Guardado | null) {
  try {
    if (g) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(g));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento (modo privado): no pasa nada.
  }
}

export function BottleScanner({ lang, labels }: { lang: Locale; labels: BottleScannerLabels }) {
  const [escena, setEscena] = useState<Escena>({ modo: "cerrada" });
  const [pagina, setPagina] = useState<Pagina>({ tipo: "inicio", aviso: null });
  const [linterna, setLinterna] = useState<{ disponible: boolean; encendida: boolean }>({
    disponible: false,
    encendida: false,
  });
  const [flash, setFlash] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const marcoRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galeriaRef = useRef<HTMLInputElement>(null);
  const nativaRef = useRef<HTMLInputElement>(null);
  const modelosRef = useRef<Promise<Modelos> | null>(null);
  // Cada intento lleva un número: si se cierra o se repite, los resultados
  // del intento anterior se descartan.
  const intentoRef = useRef(0);
  const ids = { galeria: useId(), nativa: useId() };

  const pararCamara = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLinterna({ disponible: false, encendida: false });
  }, []);

  // Un solo juego de modelos por visita; todo se cierra al salir de la página.
  useEffect(() => {
    return () => {
      pararCamara();
      const m = modelosRef.current;
      modelosRef.current = null;
      void m
        ?.then(({ lector, imagen }) => {
          lector?.cerrar();
          imagen?.cerrar();
        })
        .catch(() => {});
    };
  }, [pararCamara]);

  // Los dos modelos a la vez, con un solo progreso (pesan unos 12 y 63 MB).
  // Si uno no carga, se sigue con el otro; si no carga ninguno, es un error
  // y se podrá reintentar.
  const obtenerModelos = useCallback((): Promise<Modelos> => {
    if (!modelosRef.current) {
      const prog = [0, 0];
      const avisar = (i: number) => (p: number) => {
        prog[i] = p;
        const total = prog[0] * PESO_LECTOR + prog[1] * (1 - PESO_LECTOR);
        setEscena((e) => (e.modo === "procesando" && e.paso === "modelo" ? { ...e, pct: pct(total) } : e));
      };
      modelosRef.current = Promise.allSettled([
        import("@/lib/identificar/motor").then(({ crearMotor }) => crearMotor("texto", avisar(0))),
        import("@/lib/identificar/motor").then(({ crearMotor }) => crearMotor("imagen", avisar(1))),
      ]).then(([l, i]) => {
        if (l.status === "rejected") console.error("lector", l.reason);
        if (i.status === "rejected") console.error("imagen", i.reason);
        const m = {
          lector: l.status === "fulfilled" ? l.value : null,
          imagen: i.status === "fulfilled" ? i.value : null,
        };
        if (!m.lector && !m.imagen) throw new Error("sin modelos");
        return m;
      });
      modelosRef.current.catch(() => {
        modelosRef.current = null;
      });
    }
    return modelosRef.current;
  }, []);

  const abrirCamara = useCallback(async () => {
    intentoRef.current++;
    setEscena({ modo: "vivo", camara: "abriendo" });
    // El lector se va preparando mientras se encuadra.
    void obtenerModelos().catch(() => {});
    if (!navigator.mediaDevices?.getUserMedia) {
      setEscena({ modo: "cerrada" });
      setPagina({ tipo: "inicio", aviso: "no-disponible" });
      return;
    }
    try {
      pararCamara();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        torch?: boolean;
        focusMode?: string[];
      };
      if (caps.focusMode?.includes("continuous")) {
        void track
          .applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] })
          .catch(() => {});
      }
      setLinterna({ disponible: caps.torch === true, encendida: false });
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {});
      }
      setEscena((e) => (e.modo === "vivo" ? { modo: "vivo", camara: "lista" } : e));
    } catch (err) {
      pararCamara();
      const nombre = err instanceof DOMException ? err.name : "";
      setEscena({ modo: "cerrada" });
      setPagina({
        tipo: "inicio",
        aviso: nombre === "NotAllowedError" || nombre === "SecurityError" ? "denegada" : "no-disponible",
      });
    }
  }, [obtenerModelos, pararCamara]);

  const cerrar = useCallback(() => {
    intentoRef.current++;
    pararCamara();
    setEscena({ modo: "cerrada" });
  }, [pararCamara]);

  // Al entrar: lo último que se escaneó (al volver de una ficha) o, si se
  // llegó desde un acceso directo (?camara=1), la cámara abierta.
  useEffect(() => {
    const g = leerGuardado();
    if (g) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- estado inicial desde sessionStorage
      setPagina({ tipo: "resultados", foto: g.foto, resultado: g.resultado });
      return;
    }
    if (new URLSearchParams(window.location.search).get("camara") === "1") void abrirCamara();
  }, [abrirCamara]);

  // Con la cámara abierta: sin scroll de fondo y Escape para cerrar.
  const abierta = escena.modo !== "cerrada";
  useEffect(() => {
    if (!abierta) return;
    const html = document.documentElement;
    const antes = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = antes;
      window.removeEventListener("keydown", onKey);
    };
  }, [abierta, cerrar]);

  // `tomar` da las fotos de la botella (varias si vienen de la cámara).
  async function procesar(foto: string, tomar: (vigente: () => boolean) => Promise<ImageBitmap[]>) {
    const intento = ++intentoRef.current;
    const vigente = () => intento === intentoRef.current;
    const fallo = (clave: ErrorClave) => {
      if (vigente()) setEscena({ modo: "fallo", foto, clave });
    };

    setEscena({ modo: "procesando", foto, paso: "modelo", pct: 0 });
    const fotos = await tomar(vigente).catch(() => []);
    if (!fotos.length) return fallo("image");
    try {
      await reconocer(fotos, foto, vigente, fallo);
    } finally {
      fotos.forEach((f) => f.close());
    }
  }

  async function reconocer(
    fotos: ImageBitmap[],
    foto: string,
    vigente: () => boolean,
    fallo: (clave: ErrorClave) => void,
  ) {
    let modelos: Modelos;
    try {
      modelos = await obtenerModelos();
    } catch {
      return fallo("ocr");
    }
    if (!vigente()) return;

    // Los dos algoritmos a la vez; si uno falla, se busca con el otro.
    setEscena({ modo: "procesando", foto, paso: "leyendo", pct: 0 });
    const [leido, huellas] = await Promise.all([
      (modelos.lector?.procesar(fotos) ?? Promise.resolve("")).then(limpiarTextoOcr).catch((e) => {
        console.error("lector", e);
        return "";
      }),
      (modelos.imagen?.procesar(fotos) ?? Promise.resolve([])).catch((e): number[][] => {
        console.error("imagen", e);
        return [];
      }),
    ]);
    if (!vigente()) return;
    if (!textoBuscable(leido) && !huellas.length) return fallo(modelos.lector ? "empty" : "ocr");

    setEscena({ modo: "procesando", foto, paso: "buscando", pct: 100 });
    let r: IdentificarResultado;
    try {
      r = await identificarEtiqueta(leido, huellas);
    } catch {
      return fallo("generic");
    }
    if (!vigente()) return;
    if (r.status !== "ok") return fallo(r.message);

    guardar({ t: Date.now(), foto, resultado: r });
    setPagina({ tipo: "resultados", foto, resultado: r });
    setEscena({ modo: "cerrada" });
    window.scrollTo({ top: 0 });
  }

  function disparar() {
    const video = videoRef.current;
    const marco = marcoRef.current;
    if (escena.modo !== "vivo" || escena.camara !== "lista" || !video || !marco || !video.videoWidth) return;
    navigator.vibrate?.(12);
    setFlash((n) => n + 1);
    const zona = rectanguloDelMarco(video, marco);
    void procesar(miniatura(video, zona), async (vigente) => {
      const fotos = [await recorte(video, zona)];
      while (fotos.length < RAFAGA) {
        await esperar(ENTRE_FOTOS);
        // Cerrada o repetida: la cámara ya no es de este intento.
        if (!vigente()) return fotos;
        fotos.push(await recorte(video, zona));
      }
      pararCamara();
      return fotos;
    });
  }

  async function onArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    pararCamara();
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      intentoRef.current++;
      setEscena({ modo: "cerrada" });
      setPagina({ tipo: "inicio", aviso: null });
      return;
    }
    const zona = { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
    await procesar(miniatura(bitmap, zona), async () => {
      const foto = await recorte(bitmap, zona);
      bitmap.close();
      return [foto];
    });
  }

  async function alternarLinterna() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const encendida = !linterna.encendida;
    try {
      await track.applyConstraints({ advanced: [{ torch: encendida } as MediaTrackConstraintSet] });
      setLinterna((l) => ({ ...l, encendida }));
    } catch {
      setLinterna({ disponible: false, encendida: false });
    }
  }

  function otraVez() {
    guardar(null);
    void abrirCamara();
  }

  const entradas = (
    <>
      <input
        ref={galeriaRef}
        id={ids.galeria}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={onArchivo}
      />
      <input
        ref={nativaRef}
        id={ids.nativa}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={onArchivo}
      />
    </>
  );

  return (
    <>
      {entradas}
      {pagina.tipo === "inicio" ? (
        <Inicio
          labels={labels}
          aviso={pagina.aviso}
          onCamara={() => void abrirCamara()}
          onGaleria={() => galeriaRef.current?.click()}
          onNativa={() => nativaRef.current?.click()}
        />
      ) : (
        <Resultados
          lang={lang}
          labels={labels}
          foto={pagina.foto}
          resultado={pagina.resultado}
          onOtra={otraVez}
        />
      )}
      {abierta &&
        createPortal(
          <Visor
            labels={labels}
            escena={escena}
            flash={flash}
            linterna={linterna}
            videoRef={videoRef}
            marcoRef={marcoRef}
            onCerrar={cerrar}
            onDisparar={disparar}
            onGaleria={() => galeriaRef.current?.click()}
            onLinterna={() => void alternarLinterna()}
            onReintentar={() => void abrirCamara()}
          />,
          document.body,
        )}
    </>
  );
}

// ——— Pantalla de inicio ———————————————————————————————————————————————

function Inicio({
  labels,
  aviso,
  onCamara,
  onGaleria,
  onNativa,
}: {
  labels: BottleScannerLabels;
  aviso: "denegada" | "no-disponible" | null;
  onCamara: () => void;
  onGaleria: () => void;
  onNativa: () => void;
}) {
  return (
    <section className="flex flex-col gap-5 sm:max-w-md">
      {/* El visor en miniatura invita a tocar: abre la cámara. */}
      <button
        type="button"
        onClick={onCamara}
        aria-label={labels.take}
        className="group relative isolate flex aspect-[4/3] w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-[1.5rem] bg-[#140e10] pb-2 text-white shadow-card ring-1 ring-black/5 transition-transform duration-200 ease-out active:scale-[0.98] dark:ring-white/10"
      >
        <span aria-hidden className="scanner-preview-glow absolute inset-0 -z-10" />
        <span aria-hidden className="relative flex aspect-[4/5] h-[62%] items-center justify-center">
          <Esquinas className="text-[#f2c3cf]" />
          <BottleSilhouette className="h-[86%] text-white/20 transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
          <span className="absolute inset-0 overflow-hidden rounded-[1.25rem] motion-reduce:hidden">
            <span className="scanner-sweep absolute inset-0" />
          </span>
        </span>
        <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium text-white/90">
          <CameraIcon className="size-4" />
          {labels.frameHint}
        </span>
      </button>

      {aviso && (
        <p role="alert" className="rounded-card border border-border bg-warning-soft p-4 text-sm text-warning-soft-fg">
          {aviso === "denegada" ? labels.cameraDenied : labels.cameraUnavailable}
        </p>
      )}

      <div className="grid gap-3">
        <button type="button" onClick={onCamara} className={buttonStyles({ size: "lg", className: "w-full" })}>
          <CameraIcon className="size-5" />
          {labels.take}
        </button>
        <div className="grid gap-3">
          <button
            type="button"
            onClick={onGaleria}
            className={buttonStyles({ variant: "secondary", className: "w-full" })}
          >
            <ImageIcon className="size-5" />
            {labels.upload}
          </button>
          {aviso && (
            <button
              type="button"
              onClick={onNativa}
              className={buttonStyles({ variant: "secondary", className: "w-full" })}
            >
              <CameraIcon className="size-5" />
              {labels.nativeCamera}
            </button>
          )}
        </div>
        {!aviso && <p className="text-center text-sm text-muted">{labels.tips}</p>}
      </div>
    </section>
  );
}

// ——— Visor a pantalla completa ————————————————————————————————————————

function Visor({
  labels,
  escena,
  flash,
  linterna,
  videoRef,
  marcoRef,
  onCerrar,
  onDisparar,
  onGaleria,
  onLinterna,
  onReintentar,
}: {
  labels: BottleScannerLabels;
  escena: Exclude<Escena, { modo: "cerrada" }>;
  flash: number;
  linterna: { disponible: boolean; encendida: boolean };
  videoRef: React.RefObject<HTMLVideoElement | null>;
  marcoRef: React.RefObject<HTMLDivElement | null>;
  onCerrar: () => void;
  onDisparar: () => void;
  onGaleria: () => void;
  onLinterna: () => void;
  onReintentar: () => void;
}) {
  const vivo = escena.modo === "vivo";
  const lista = vivo && escena.camara === "lista";
  const foto = escena.modo === "procesando" || escena.modo === "fallo" ? escena.foto : null;
  const disparadorRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (lista) disparadorRef.current?.focus({ preventScroll: true });
  }, [lista]);

  const estado =
    escena.modo === "procesando"
      ? escena.paso === "modelo"
        ? plantilla(labels.loadingModel, { pct: escena.pct })
        : escena.paso === "leyendo"
          ? labels.reading
          : labels.searching
      : escena.modo === "vivo" && escena.camara === "abriendo"
        ? labels.cameraStarting
        : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.title}
      className="scanner-enter fixed inset-0 z-50 flex flex-col overflow-hidden bg-black text-white select-none"
      style={{ touchAction: "none" }}
    >
      {/* El vídeo siempre montado (el ref lo necesita al abrir); oculto tras disparar. */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        aria-hidden
        className={cn(
          "absolute inset-0 size-full object-cover transition-opacity duration-300",
          lista ? "opacity-100" : "opacity-0",
        )}
      />

      {/* Barra superior */}
      <div className="relative z-10 flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),1rem)]">
        <BotonRedondo label={labels.close} onClick={onCerrar}>
          <CloseIcon className="size-5" />
        </BotonRedondo>
        {linterna.disponible && vivo ? (
          <BotonRedondo
            label={linterna.encendida ? labels.torchOff : labels.torchOn}
            onClick={onLinterna}
            pressed={linterna.encendida}
          >
            <TorchIcon className="size-5" />
          </BotonRedondo>
        ) : (
          <span className="size-11" />
        )}
      </div>

      {/* Recuadro: lo de fuera queda oscurecido con una sombra enorme. */}
      <div className="relative flex flex-1 items-center justify-center px-6">
        <div
          ref={marcoRef}
          className="scanner-frame relative aspect-[4/5] w-[min(78vw,22rem,calc((100dvh-15rem)*0.8))] rounded-[1.25rem]"
          style={{ boxShadow: "0 0 0 100vmax rgb(0 0 0 / 0.62)" }}
        >
          {foto && (
            // Miniatura local (data:): <img> nativo.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={foto}
              alt={labels.preview}
              className="scanner-still absolute inset-0 size-full rounded-[1.25rem] object-cover"
            />
          )}
          <Esquinas className={cn("transition-colors duration-300", lista ? "text-white" : "text-white/70")} />
          {escena.modo === "procesando" && (
            <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[1.25rem] motion-reduce:hidden">
              <span className="scanner-sweep absolute inset-0" />
            </span>
          )}
        </div>
        {/* Destello al disparar: se reinicia con cada foto (key). */}
        {flash > 0 && <span key={flash} aria-hidden className="scanner-flash pointer-events-none absolute inset-0 bg-white" />}
      </div>

      {/* Estado y errores */}
      <div className="relative z-10 flex min-h-20 flex-col items-center justify-end gap-3 px-6 pb-4 text-center">
        <p role="status" aria-live="polite" className="text-[0.95rem] font-medium text-white/90 empty:hidden">
          {estado ?? (lista ? labels.frameHint : "")}
        </p>
        {escena.modo === "procesando" && (
          <span aria-hidden className="h-1 w-40 overflow-hidden rounded-full bg-white/15">
            <span
              className={cn(
                "block h-full rounded-full bg-white transition-[width] duration-300 ease-out",
                escena.paso !== "modelo" && "scanner-indeterminate",
              )}
              style={{ width: `${escena.paso !== "modelo" ? 40 : Math.max(6, escena.pct)}%` }}
            />
          </span>
        )}
        {escena.modo === "procesando" && escena.paso === "modelo" && escena.pct < 100 && (
          <p className="text-xs text-white/60">{labels.loadingModelFirst}</p>
        )}
        {escena.modo === "fallo" && (
          <div role="alert" className="scanner-rise flex max-w-sm flex-col items-center gap-3">
            <p className="text-[0.95rem] text-white">{labels.errors[escena.clave]}</p>
          </div>
        )}
      </div>

      {/* Barra inferior: galería · disparador · (hueco) */}
      <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center px-8 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-2">
        <div className="justify-self-start">
          <BotonRedondo label={labels.upload} onClick={onGaleria}>
            <ImageIcon className="size-5" />
          </BotonRedondo>
        </div>
        {escena.modo === "fallo" ? (
          <button
            type="button"
            onClick={onReintentar}
            className="h-14 rounded-full bg-white px-6 text-base font-semibold text-black transition-transform duration-150 ease-out active:scale-95"
          >
            {labels.tryAgain}
          </button>
        ) : (
          <button
            ref={disparadorRef}
            type="button"
            onClick={onDisparar}
            disabled={!lista}
            aria-label={labels.shutter}
            className={cn(
              "group grid size-[4.75rem] place-items-center rounded-full border-4 border-white/90 transition-[opacity,transform] duration-200 ease-out disabled:opacity-40",
              escena.modo === "procesando" && "invisible scale-75 opacity-0",
            )}
          >
            <span className="size-[3.6rem] rounded-full bg-white transition-transform duration-150 ease-out group-active:scale-[0.86]" />
          </button>
        )}
        <span />
      </div>
    </div>
  );
}

function BotonRedondo({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        "grid size-11 place-items-center rounded-full backdrop-blur-md transition-[transform,background-color] duration-150 ease-out active:scale-90",
        pressed ? "bg-white text-black" : "bg-white/15 text-white hover:bg-white/25",
      )}
    >
      {children}
    </button>
  );
}

function Esquinas({ className }: { className?: string }) {
  // Cuatro escuadras redondeadas, como un visor.
  const c = "absolute size-9 border-current";
  return (
    <span aria-hidden className={cn("pointer-events-none absolute -inset-1", className)}>
      <span className={cn(c, "left-0 top-0 rounded-tl-[1.4rem] border-l-[3px] border-t-[3px]")} />
      <span className={cn(c, "right-0 top-0 rounded-tr-[1.4rem] border-r-[3px] border-t-[3px]")} />
      <span className={cn(c, "bottom-0 left-0 rounded-bl-[1.4rem] border-b-[3px] border-l-[3px]")} />
      <span className={cn(c, "bottom-0 right-0 rounded-br-[1.4rem] border-b-[3px] border-r-[3px]")} />
    </span>
  );
}

function BottleSilhouette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 200" aria-hidden className={className} fill="currentColor">
      <path d="M24 4h12v40c0 10 16 22 16 46v100a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V90c0-24 16-36 16-46z" />
      <rect x="12" y="104" width="36" height="46" rx="3" className="fill-current opacity-60" />
    </svg>
  );
}

// ——— Resultados ——————————————————————————————————————————————————————

function Resultados({
  lang,
  labels,
  foto,
  resultado,
  onOtra,
}: {
  lang: Locale;
  labels: BottleScannerLabels;
  foto: string;
  resultado: Resultado;
  onOtra: () => void;
}) {
  const { coincidencias, anada } = resultado;
  const consulta = resultado.texto.split("\n").find((l) => l.trim().length >= 3)?.trim() ?? "";
  const buscarHref = `${localePath(lang, "/buscar")}${consulta ? `?${new URLSearchParams({ q: consulta })}` : ""}`;
  const sugerirHref = `${localePath(lang, "/sugerir")}?tipo=vino_nuevo`;
  const [primera, ...resto] = coincidencias;

  const cabecera = (
    <div className="scanner-rise flex items-center gap-4" style={{ "--i": 0 } as React.CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (data:) */}
      <img
        src={foto}
        alt={labels.preview}
        className="size-16 shrink-0 rotate-[-3deg] rounded-xl border-2 border-surface object-cover shadow-card"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id="identificar-resultados" className="text-2xl font-semibold leading-tight">
          {primera ? (resto.length ? labels.resultsTitle : labels.resultsTitleOne) : labels.noneTitle}
        </h2>
        {anada !== null && primera && (
          <p className="text-sm text-muted">{plantilla(labels.vintageDetected, { anio: anada })}</p>
        )}
      </div>
    </div>
  );

  const pie = (
    <div className="sticky bottom-[var(--nav-offset,0px)] -mx-4 mt-2 border-t border-border bg-bg/90 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
      <button type="button" onClick={onOtra} className={buttonStyles({ size: "lg", className: "w-full sm:w-auto" })}>
        <CameraIcon className="size-5" />
        {labels.retake}
      </button>
    </div>
  );

  if (!primera) {
    return (
      <section aria-labelledby="identificar-resultados" className="flex flex-col gap-5 sm:max-w-xl">
        {cabecera}
        <div className="scanner-rise flex flex-col gap-4 rounded-card border border-border bg-surface p-5" style={{ "--i": 1 } as React.CSSProperties}>
          <p className="text-muted">{labels.noneText}</p>
          <div className="grid grid-cols-2 gap-3">
            <NextLink href={buscarHref} className={buttonStyles({ variant: "secondary", size: "sm" })}>
              {labels.searchCatalog}
            </NextLink>
            <NextLink href={sugerirHref} className={buttonStyles({ variant: "ghost", size: "sm" })}>
              {labels.suggest}
            </NextLink>
          </div>
        </div>
        {pie}
      </section>
    );
  }

  return (
    <section aria-labelledby="identificar-resultados" className="flex flex-col gap-5 sm:max-w-xl">
      {cabecera}
      <TarjetaPrincipal lang={lang} labels={labels} vino={primera} anada={anada} destacada={resto.length > 0} />
      {resto.length > 0 && (
        <ol className="flex flex-col gap-2.5" aria-label={labels.resultsHint}>
          {resto.map((c, i) => (
            <li key={c.vinoSlug} className="scanner-rise" style={{ "--i": i + 2 } as React.CSSProperties}>
              <TarjetaCompacta lang={lang} labels={labels} vino={c} />
            </li>
          ))}
        </ol>
      )}
      <p
        className="scanner-rise flex flex-wrap gap-x-4 gap-y-1 text-sm"
        style={{ "--i": resto.length + 2 } as React.CSSProperties}
      >
        <NextLink href={buscarHref} className="font-medium text-primary underline-offset-4 hover:underline">
          {labels.searchCatalog}
        </NextLink>
        <NextLink href={sugerirHref} className="font-medium text-primary underline-offset-4 hover:underline">
          {labels.suggest}
        </NextLink>
      </p>
      {pie}
    </section>
  );
}

function cavaHref(lang: Locale, slug: string) {
  return `${localePath(lang, "/yo/cava/nueva")}?${new URLSearchParams({ vino: slug })}`;
}

function TarjetaPrincipal({
  lang,
  labels,
  vino,
  anada,
  destacada,
}: {
  lang: Locale;
  labels: BottleScannerLabels;
  vino: Coincidencia;
  anada: number | null;
  destacada: boolean;
}) {
  return (
    <article
      className="scanner-rise relative overflow-hidden rounded-[1.25rem] border border-border bg-surface shadow-card"
      style={{ "--i": 1 } as React.CSSProperties}
    >
      <div className="flex gap-4 p-4">
        <CatalogImage
          src={vino.imagenUrl}
          alt={vino.imagenAlt ?? ""}
          kind="vino"
          tipoVino={vino.tipo}
          placeholderLabel={labels.placeholderAlt[vino.tipo]}
          className="w-24 shrink-0 rounded-xl bg-surface-2"
        />
        <div className="flex min-w-0 flex-col gap-2 py-1">
          {destacada && (
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">{labels.bestMatch}</span>
          )}
          <h3 className="font-display text-xl font-semibold leading-snug text-balance">
            <NextLink href={localePath(lang, `/vino/${vino.vinoSlug}`)} className="hover:underline underline-offset-4">
              {vino.vinoNombre}
            </NextLink>
          </h3>
          <p className="text-sm text-muted">{vino.bodegaNombre}</p>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="primary">{labels.wineTypes[vino.tipo]}</Badge>
            {anada !== null && <Badge tone="accent">{plantilla(labels.vintage, { anio: anada })}</Badge>}
            {vino.denominacion && <Badge>{vino.denominacion}</Badge>}
            {vino.bodegaReconocida && <Badge tone="success">{labels.wineryMatch}</Badge>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border p-3">
        <NextLink href={localePath(lang, `/vino/${vino.vinoSlug}`)} className={buttonStyles({ className: "w-full" })}>
          {labels.viewWine}
        </NextLink>
        <NextLink href={cavaHref(lang, vino.vinoSlug)} className={buttonStyles({ variant: "secondary", className: "w-full" })}>
          {labels.addToCellar}
        </NextLink>
      </div>
    </article>
  );
}

function TarjetaCompacta({ lang, labels, vino }: { lang: Locale; labels: BottleScannerLabels; vino: Coincidencia }) {
  return (
    <article className="relative flex items-center gap-3 rounded-card border border-border bg-surface p-2.5 pr-3 transition-colors hover:border-border-strong has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ring">
      <CatalogImage
        src={vino.imagenUrl}
        alt={vino.imagenAlt ?? ""}
        kind="vino"
        tipoVino={vino.tipo}
        placeholderLabel={labels.placeholderAlt[vino.tipo]}
        className="w-12 shrink-0 rounded-lg bg-surface-2"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="line-clamp-2 font-semibold leading-snug">
          <NextLink
            href={localePath(lang, `/vino/${vino.vinoSlug}`)}
            className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none"
          >
            {vino.vinoNombre}
          </NextLink>
        </h3>
        <p className="truncate text-sm text-muted">
          {vino.bodegaNombre} · {labels.wineTypes[vino.tipo]}
        </p>
      </div>
      <NextLink
        href={cavaHref(lang, vino.vinoSlug)}
        className={buttonStyles({ variant: "ghost", size: "sm", className: "relative z-10 shrink-0 text-primary" })}
      >
        {labels.addToCellar}
      </NextLink>
    </article>
  );
}
