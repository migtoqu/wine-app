"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap, Marker, StyleSpecification } from "maplibre-gl";
import { Button } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/es";
import type { BodegaMapa, TipoVino } from "@/lib/catalog/types";
import {
  filtrar,
  filtrosAParams,
  hayFiltros,
  PRECIOS_MAPA,
  rangoPrecio,
  SIN_FILTROS,
  TIPOS_MAPA,
  type FiltrosMapa,
} from "@/lib/map/filtros";
import {
  aGeoJson,
  cercanas,
  esAproximada,
  nombreReferencia,
  type BodegaCercana,
  type Punto,
  type Referencia,
} from "@/lib/map/geo";
import { guardarUbicacion } from "@/lib/personal/ubicacion-actions";

// Mapa de bodegas con MapLibre sobre teselas de OpenStreetMap (atribución obligatoria) y
// agrupación (clustering) de la propia fuente GeoJSON. «Cerca de mí» se calcula aquí, con
// los puntos ya cargados: la posición del usuario solo se envía al servidor si pide
// guardarla como ubicación de referencia (redondeada a ≈1 km).

// Solo cadenas: un Client Component no puede recibir funciones del diccionario.
export type MapLabels = Omit<Dictionary["map"], "intro">;
type Labels = MapLabels;
type Opcion = { slug: string; nombre: string };
export type MapOptions = { denominaciones: Opcion[]; provincias: Opcion[]; tipos: Record<TipoVino, string> };
type Props = {
  lang: Locale;
  bodegas: BodegaMapa[];
  labels: Labels;
  referencia?: Referencia | null;
  filtrosIniciales?: FiltrosMapa;
  opciones: MapOptions;
};

const selectClass = "h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-base text-fg";

type Cerca =
  | { estado: "inactivo" | "buscando" | "error"; lista: BodegaCercana[] }
  | { estado: "ok"; lista: BodegaCercana[]; origen: "actual" | "referencia"; punto: Punto };

const ESPANA: [number, number] = [-3.7, 40.1];
const OSM_ATRIBUCION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

const ESTILO: StyleSpecification = {
  version: 8,
  // Solo para el número de los grupos.
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: OSM_ATRIBUCION,
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

function colorPrimario(): string {
  if (typeof window === "undefined") return "#7a1f3d";
  const v = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
  return v || "#7a1f3d";
}

export function WineryMap({ lang, bodegas, labels, referencia = null, filtrosIniciales = SIN_FILTROS, opciones }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapLibreMap | null>(null);
  const marcador = useRef<Marker | null>(null);
  const router = useRouter();
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  // Con ubicación de referencia guardada, la lista de cercanas sale ya al entrar.
  const [cerca, setCerca] = useState<Cerca>(() =>
    referencia
      ? {
          estado: "ok",
          lista: cercanas(filtrar(bodegas, filtrosIniciales), referencia, 10, 150),
          origen: "referencia",
          punto: referencia,
        }
      : { estado: "inactivo", lista: [] },
  );
  const [guardado, setGuardado] = useState<"inactivo" | "guardando" | "ok" | "error">("inactivo");
  const [filtros, setFiltros] = useState<FiltrosMapa>(filtrosIniciales);
  const lugarInicial = Boolean(filtrosIniciales.do || filtrosIniciales.provincia);
  const visibles = useMemo(() => filtrar(bodegas, filtros), [bodegas, filtros]);
  const geojson = useMemo(() => aGeoJson(visibles), [visibles]);
  // El mapa se crea una vez: lee los datos filtrados del momento a través de esta referencia.
  const geojsonRef = useRef(geojson);

  // Solo las opciones con alguna bodega en el mapa (con lo que trae cada punto).
  const opcionesDo = useMemo(() => {
    const hay = new Set(bodegas.flatMap((b) => b.denominaciones));
    return opciones.denominaciones.filter((d) => hay.has(d.slug));
  }, [bodegas, opciones.denominaciones]);
  const opcionesProvincia = useMemo(() => {
    const hay = new Set(bodegas.map((b) => b.provincia_slug));
    return opciones.provincias.filter((p) => hay.has(p.slug));
  }, [bodegas, opciones.provincias]);

  useEffect(() => {
    let cancelado = false;
    let instancia: MapLibreMap | null = null;
    (async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (cancelado || !contenedor.current) return;
        // Con el bundler no se puede deducir la URL del worker: lo copia scripts/copiar-maplibre-worker.mjs.
        maplibre.setWorkerUrl(`/vendor/maplibre-gl-worker-${maplibre.getVersion()}.mjs`);
        const primario = colorPrimario();
        instancia = new maplibre.Map({
          container: contenedor.current,
          style: ESTILO,
          center: ESPANA,
          zoom: 5,
          minZoom: 4,
          maxZoom: 18,
          attributionControl: { compact: false },
        });
        mapa.current = instancia;
        instancia.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        instancia.on("error", (e) => console.warn("mapa:", e.error?.message));

        instancia.on("load", () => {
          if (!instancia) return;
          instancia.addSource("bodegas", {
            type: "geojson",
            data: geojsonRef.current,
            cluster: true,
            clusterRadius: 45,
            clusterMaxZoom: 12,
          });
          instancia.addLayer({
            id: "grupos",
            type: "circle",
            source: "bodegas",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": primario,
              "circle-opacity": 0.85,
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 2,
              "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 50, 24, 150, 30],
            },
          });
          instancia.addLayer({
            id: "grupos-numero",
            type: "symbol",
            source: "bodegas",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["get", "point_count_abbreviated"],
              "text-font": ["Open Sans Semibold"],
              "text-size": 13,
            },
            paint: { "text-color": "#ffffff" },
          });
          // Bodega: punto relleno; centroide de municipio: aro hueco (nunca parece exacto).
          instancia.addLayer({
            id: "bodegas",
            type: "circle",
            source: "bodegas",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["case", ["get", "aproximada"], "#ffffff", primario],
              "circle-stroke-color": primario,
              "circle-stroke-width": ["case", ["get", "aproximada"], 2.5, 1.5],
              "circle-radius": ["case", ["get", "aproximada"], 7, 6],
            },
          });

          instancia.on("click", "grupos", async (e) => {
            const f = e.features?.[0];
            if (!f || f.geometry.type !== "Point") return;
            const fuente = instancia!.getSource("bodegas") as GeoJSONSource;
            const zoom = await fuente.getClusterExpansionZoom(f.properties.cluster_id as number);
            instancia!.easeTo({ center: f.geometry.coordinates as [number, number], zoom });
          });
          instancia.on("click", "bodegas", (e) => {
            const f = e.features?.[0];
            if (!f || f.geometry.type !== "Point") return;
            const p = f.properties as PropsPopup;
            new maplibre.Popup({ closeButton: true, maxWidth: "260px" })
              .setLngLat(f.geometry.coordinates as [number, number])
              .setDOMContent(popup(p, lang, labels, (href) => router.push(href)))
              .addTo(instancia!);
          });
          for (const capa of ["grupos", "bodegas"]) {
            instancia.on("mouseenter", capa, () => (instancia!.getCanvas().style.cursor = "pointer"));
            instancia.on("mouseleave", capa, () => (instancia!.getCanvas().style.cursor = ""));
          }
          setEstado("listo");
          // Con un filtro de lugar desde la URL, se encuadra en lo filtrado.
          encuadrar(instancia, geojsonRef.current.features, lugarInicial);
        });
      } catch (e) {
        console.error(e);
        if (!cancelado) setEstado("error");
      }
    })();
    return () => {
      cancelado = true;
      instancia?.remove();
      mapa.current = null;
    };
    // El mapa se crea una vez; los datos no cambian durante la visita.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cada cambio de filtros: puntos nuevos, URL compartible y encuadre si cambió el lugar.
  const primeraVez = useRef(true);
  useEffect(() => {
    geojsonRef.current = geojson;
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    const m = mapa.current;
    (m?.getSource("bodegas") as GeoJSONSource | undefined)?.setData(geojson);
    const q = filtrosAParams(filtros).toString();
    window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}`);
    if (m && estado === "listo") encuadrar(m, geojson.features, Boolean(filtros.do || filtros.provincia));
    // «Cerca de mí» también respeta los filtros.
    setCerca((c) => (c.estado === "ok" ? { ...c, lista: cercanas(visibles, c.punto, 10, 150) } : c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geojson]);

  function cambiar<K extends keyof FiltrosMapa>(clave: K, valor: FiltrosMapa[K]) {
    setFiltros((f) => ({ ...f, [clave]: valor }));
  }

  async function mostrarEnMapa(punto: Punto, lista: BodegaCercana[]) {
    const m = mapa.current;
    if (!m) return;
    const maplibre = await import("maplibre-gl");
    marcador.current?.remove();
    marcador.current = new maplibre.Marker({ color: "#2563eb" }).setLngLat([punto.lng, punto.lat]).addTo(m);
    if (lista.length > 0) {
      const limites = new maplibre.LngLatBounds([punto.lng, punto.lat], [punto.lng, punto.lat]);
      for (const b of lista) limites.extend([b.lng, b.lat]);
      m.fitBounds(limites, { padding: 48, maxZoom: 13 });
    } else {
      m.easeTo({ center: [punto.lng, punto.lat], zoom: 9 });
    }
  }

  // La referencia guardada se pinta en cuanto el mapa está listo (una vez).
  const referenciaPintada = useRef(false);
  useEffect(() => {
    if (estado !== "listo" || referenciaPintada.current || cerca.estado !== "ok" || cerca.origen !== "referencia") return;
    // Un enlace a una D.O. o provincia manda sobre la ubicación de referencia.
    if (lugarInicial) return;
    referenciaPintada.current = true;
    void mostrarEnMapa(cerca.punto, cerca.lista);
  }, [estado, cerca, lugarInicial]);

  async function guardarReferencia() {
    if (cerca.estado !== "ok") return;
    setGuardado("guardando");
    const r = await guardarUbicacion({
      lang,
      lat: cerca.punto.lat,
      lng: cerca.punto.lng,
      nombre: nombreReferencia(bodegas, cerca.punto),
    }).catch(() => ({ ok: false }));
    setGuardado(r.ok ? "ok" : "error");
  }

  function buscarCerca() {
    if (!("geolocation" in navigator)) {
      setCerca({ estado: "error", lista: [] });
      return;
    }
    setCerca({ estado: "buscando", lista: [] });
    setGuardado("inactivo");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const yo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const lista = cercanas(visibles, yo, 10, 150);
        setCerca({ estado: "ok", lista, origen: "actual", punto: yo });
        void mostrarEnMapa(yo, lista);
      },
      () => setCerca({ estado: "error", lista: [] }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  }

  const filtrosActivos = hayFiltros(filtros);
  return (
    <div className="flex flex-col gap-4">
      <form
        role="search"
        aria-label={labels.filtersLabel}
        onSubmit={(e) => e.preventDefault()}
        className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{labels.filterRegion}</span>
          <select className={selectClass} value={filtros.do ?? ""} onChange={(e) => cambiar("do", e.target.value || null)}>
            <option value="">{labels.anyRegion}</option>
            {opcionesDo.map((d) => (
              <option key={d.slug} value={d.slug}>{d.nombre}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{labels.filterProvince}</span>
          <select
            className={selectClass}
            value={filtros.provincia ?? ""}
            onChange={(e) => cambiar("provincia", e.target.value || null)}
          >
            <option value="">{labels.anyProvince}</option>
            {opcionesProvincia.map((p) => (
              <option key={p.slug} value={p.slug}>{p.nombre}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{labels.filterType}</span>
          <select
            className={selectClass}
            value={filtros.tipo ?? ""}
            onChange={(e) => cambiar("tipo", (e.target.value || null) as TipoVino | null)}
          >
            <option value="">{labels.anyType}</option>
            {TIPOS_MAPA.map((t) => (
              <option key={t} value={t}>{opciones.tipos[t]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{labels.filterPrice}</span>
          <select
            className={selectClass}
            value={filtros.precio ?? ""}
            onChange={(e) => cambiar("precio", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">{labels.anyPrice}</option>
            {PRECIOS_MAPA.map((p) => (
              <option key={p} value={p}>{labels.priceUpTo.replace("{n}", String(p))}</option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
          <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={filtros.enoturismo}
              onChange={(e) => cambiar("enoturismo", e.target.checked)}
              className="size-5 shrink-0 accent-primary"
            />
            {labels.filterTourism}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted" aria-live="polite">
              {filtrosActivos
                ? labels.filteredCount.replace("{n}", String(visibles.length)).replace("{total}", String(bodegas.length))
                : null}
            </p>
            {filtrosActivos && (
              <Button size="sm" variant="secondary" type="button" onClick={() => setFiltros(SIN_FILTROS)}>
                {labels.clearFilters}
              </Button>
            )}
          </div>
        </div>
        {filtros.precio != null && <p className="text-xs text-muted sm:col-span-2 lg:col-span-4">{labels.priceNote}</p>}
      </form>
      {filtrosActivos && visibles.length === 0 && <p className="text-sm text-muted">{labels.noMatches}</p>}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-full bg-primary" />
          {labels.legendExact}
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-full border-2 border-primary bg-white" />
          {labels.legendApprox}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-card border border-border bg-surface-2">
        <div
          ref={contenedor}
          role="region"
          aria-label={labels.regionLabel}
          className="h-[65vh] min-h-[22rem] w-full"
        />
        {estado !== "listo" && (
          <p className="absolute inset-0 grid place-items-center text-sm text-muted" aria-live="polite">
            {estado === "error" ? labels.unavailable : labels.loading}
          </p>
        )}
      </div>
      <p className="text-xs text-muted">{labels.attribution}</p>

      <section className="flex flex-col gap-3" aria-labelledby="cerca-de-mi">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={buscarCerca} disabled={cerca.estado === "buscando"}>
            {cerca.estado === "buscando" ? labels.locating : referencia ? labels.useCurrent : labels.nearMe}
          </Button>
          <p className="text-sm text-muted">{labels.nearMeHint}</p>
        </div>
        <div aria-live="polite">
          {cerca.estado === "error" && <p className="text-sm text-danger">{labels.geoDenied}</p>}
          {cerca.estado === "ok" && (
            <>
              <h2 id="cerca-de-mi" className="text-xl font-semibold">
                {cerca.origen === "referencia"
                  ? [labels.nearReference, referencia?.nombre].filter(Boolean).join(" · ")
                  : labels.nearTitle}
              </h2>
              {cerca.origen === "actual" && (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {guardado !== "ok" && (
                    <Button size="sm" variant="secondary" onClick={guardarReferencia} disabled={guardado === "guardando"}>
                      {guardado === "guardando" ? labels.savingReference : labels.saveReference}
                    </Button>
                  )}
                  {guardado === "ok" && <p className="text-sm text-success-soft-fg">{labels.savedReference}</p>}
                  {guardado === "error" && <p className="text-sm text-danger">{labels.saveReferenceError}</p>}
                </div>
              )}
              {cerca.lista.length === 0 ? (
                <p className="text-sm text-muted">{labels.nearNone}</p>
              ) : (
                <ol className="mt-2 divide-y divide-border rounded-card border border-border bg-surface">
                  {cerca.lista.map((b) => (
                    <li key={b.id} className="flex items-baseline justify-between gap-4 px-4 py-3">
                      <div className="flex flex-col">
                        <NextLink
                          href={localePath(lang, `/bodega/${b.slug}`)}
                          className="font-semibold text-fg underline decoration-1 underline-offset-4 hover:decoration-2"
                        >
                          {b.nombre}
                        </NextLink>
                        <span className="text-sm text-muted">
                          {[b.municipio, b.provincia !== b.municipio ? b.provincia : null].filter(Boolean).join(", ")}
                          {esAproximada(b) ? ` · ${labels.approxNote}` : ""}
                        </span>
                      </div>
                      <span className="shrink-0 text-sm tabular-nums text-muted">
                        {new Intl.NumberFormat(lang, { maximumFractionDigits: b.distanciaKm < 10 ? 1 : 0 }).format(
                          b.distanciaKm,
                        )}{" "}
                        {labels.kilometers}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

type PropsPopup = {
  slug: string;
  nombre: string;
  lugar: string;
  aproximada: boolean | string;
  precio_min?: number | string | null;
  precio_max?: number | string | null;
};

/** Encuadra el mapa en los puntos (si `siempre` es falso, no hace nada). */
function encuadrar(m: MapLibreMap, features: { geometry: { coordinates: [number, number] } }[], siempre: boolean) {
  if (!siempre || features.length === 0) return;
  let [minX, minY] = features[0]!.geometry.coordinates;
  let [maxX, maxY] = [minX, minY];
  for (const f of features) {
    const [x, y] = f.geometry.coordinates;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  m.fitBounds(
    [
      [minX, minY],
      [maxX, maxY],
    ],
    { padding: 48, maxZoom: 12, duration: 600 },
  );
}

/** Contenido del popup como DOM (sin HTML interpolado: los nombres vienen de fuentes externas). */
function popup(
  p: PropsPopup,
  lang: Locale,
  labels: Labels,
  navegar: (href: string) => void,
): HTMLElement {
  const raiz = document.createElement("div");
  raiz.className = "flex flex-col gap-1 text-sm text-neutral-900";
  const titulo = document.createElement("strong");
  titulo.className = "text-base";
  titulo.textContent = p.nombre;
  raiz.append(titulo);
  if (p.lugar) {
    const lugar = document.createElement("span");
    lugar.textContent = p.lugar;
    raiz.append(lugar);
  }
  // MapLibre serializa las propiedades de la fuente: el booleano puede llegar como texto.
  if (p.aproximada === true || p.aproximada === "true") {
    const nota = document.createElement("span");
    nota.className = "text-xs italic text-neutral-600";
    nota.textContent = labels.approxNote;
    raiz.append(nota);
  }
  // MapLibre puede pasar los números como texto y los null como "null".
  const num = (x: unknown) => (x == null || x === "null" || x === "" ? null : Number(x));
  const precio = rangoPrecio(lang, num(p.precio_min), num(p.precio_max));
  if (precio) {
    const linea = document.createElement("span");
    linea.textContent = `${labels.pricePerBottle}: ${precio}`;
    raiz.append(linea);
  }
  const href = localePath(lang, `/bodega/${p.slug}`);
  const enlace = document.createElement("a");
  enlace.href = href;
  enlace.className = "mt-1 font-semibold underline underline-offset-4";
  enlace.textContent = labels.viewWinery;
  enlace.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navegar(href);
  });
  raiz.append(enlace);
  return raiz;
}
