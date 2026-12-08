import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isValidSlug, PAGE_SIZE, toListarBodegasArgs, toListarVinosArgs, type SearchFilters } from "./filters";
import { otrosNombres, sortAnadas } from "./format";
import { createPublicClient } from "./public-client";
import type {
  BodegaFicha,
  BodegaMapa,
  PrecioBotella,
  ProvinciaDetalle,
  ProvinciaResumen,
  BodegaListItem,
  CatalogImage,
  DenominacionDetalle,
  DenominacionRef,
  SedeBodega,
  DenominacionResumen,
  FilterOption,
  Oferta,
  Premio,
  ResenaExterna,
  Procedencias,
  Resumen,
  SearchSuggestion,
  ServicioBodega,
  VariedadDetalle,
  VariedadResumen,
  VinoFicha,
  VinoListItem,
} from "./types";

// Lecturas del catálogo, todas cacheadas con 'use cache'.
//   * Fichas: perfil "catalogo" de next.config.ts (los datos cambian cada
//     semana) y etiquetas para invalidarlas a demanda con revalidateTag.
//   * Búsquedas: perfil "hours", con los filtros ya normalizados como clave.
// Los errores de Supabase se lanzan para que los recoja el error boundary.

export const CATALOG_TAG = "catalogo";
// Ofertas y precios (comparador): se puede invalidar sin tocar el resto del catálogo.
export const OFERTAS_TAG = "ofertas";
// Premios y puntuaciones (certámenes): se puede invalidar sin tocar el resto del catálogo.
export const PREMIOS_TAG = "premios";
// Reseñas externas (resenas_externas).
export const RESENAS_TAG = "resenas";

type RawImage = {
  url: string;
  alt: string | null;
  atribucion: string | null;
  tipo: string;
  principal: boolean;
  orden: number;
  estado_enlace: string;
};

const IMAGE_FIELDS = "url, alt, atribucion, tipo, principal, orden, estado_enlace";

// Nunca salen del servidor las imágenes ocultas por el comprobador de enlaces.
function visibleImages(images: RawImage[] | null, preferTipo: string): CatalogImage[] {
  return (images ?? [])
    .filter((i) => i.estado_enlace !== "oculto")
    .sort(
      (a, b) =>
        Number(b.principal) - Number(a.principal) ||
        Number(b.tipo === preferTipo) - Number(a.tipo === preferTipo) ||
        a.orden - b.orden,
    )
    .map(({ url, alt, atribucion }) => ({ url, alt, atribucion }));
}

type EntidadFicha = "bodega" | "vino" | "anada";

// Enlaces ocultos por el comprobador (o el admin). Llegan en la misma consulta
// de la ficha como campo calculado `enlaces_ocultos` (URLs, sin más datos) y
// nunca salen del servidor.
type ConOcultos = { id: string; enlaces_ocultos: string[] | null };

function ocultosPorId(filas: ConOcultos[]): Map<string, Set<string>> {
  return new Map(filas.map((f) => [f.id, new Set(f.enlaces_ocultos ?? [])]));
}

function visible(url: string | null, ocultas: Set<string> | undefined): string | null {
  return url && ocultas?.has(url) ? null : url;
}

// Procedencia por campo y resúmenes propios de un conjunto de entidades
// (tablas polimórficas: sin FK a la entidad, así que van en consultas aparte).
async function procedenciaYResumenes(
  tipo: EntidadFicha,
  ids: string[],
  ocultos: Map<string, Set<string>> = new Map(),
): Promise<{ procedencia: Map<string, Procedencias>; resumenes: Map<string, Resumen[]> }> {
  const procedencia = new Map<string, Procedencias>();
  const resumenes = new Map<string, Resumen[]>();
  if (ids.length === 0) return { procedencia, resumenes };
  const client = createPublicClient();
  // `fuentes` es pequeña (decenas de filas) y no hay FK desde resumenes.fuentes
  // (uuid[]): se lee entera en paralelo en vez de en una tercera ida y vuelta.
  const [proc, res, fts] = await Promise.all([
    client
      .from("procedencia_campos")
      .select("entidad_id, campo, origen, url, observado_en, fuente:fuentes(nombre, url_base)")
      .eq("entidad_tipo", tipo)
      .in("entidad_id", ids),
    client
      .from("resumenes")
      .select("entidad_id, campo, idioma, texto, fuentes")
      .eq("entidad_tipo", tipo)
      .in("entidad_id", ids),
    client.from("fuentes").select("id, nombre, url_base"),
  ]);
  if (proc.error) throw new Error(`procedencia(${tipo}): ${proc.error.message}`);
  if (res.error) throw new Error(`resumenes(${tipo}): ${res.error.message}`);

  for (const p of proc.data) {
    const m = procedencia.get(p.entidad_id) ?? {};
    // Un enlace de procedencia oculto deja paso a la portada de la fuente.
    const url = visible(p.url, ocultos.get(p.entidad_id));
    m[p.campo] = { origen: p.origen, fuente: p.fuente, url, observado_en: p.observado_en };
    procedencia.set(p.entidad_id, m);
  }

  if (fts.error) throw new Error(`fuentes: ${fts.error.message}`);
  const fuentes = new Map(fts.data.map((x) => [x.id, { nombre: x.nombre, url_base: x.url_base }]));
  for (const r of res.data) {
    const lista = resumenes.get(r.entidad_id) ?? [];
    lista.push({
      campo: r.campo,
      idioma: r.idioma,
      texto: r.texto,
      fuentes: r.fuentes.flatMap((id) => (fuentes.has(id) ? [fuentes.get(id)!] : [])),
    });
    resumenes.set(r.entidad_id, lista);
  }
  return { procedencia, resumenes };
}

export async function getVino(slug: string): Promise<VinoFicha | null> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `vino:${slug}`);
  if (!isValidSlug(slug)) return null;

  const { data, error } = await createPublicClient()
    .from("vinos")
    .select(
      `id, slug, nombre, tipo, crianza, descripcion, elaboracion, updated_at, enlaces_ocultos,
       bodega:bodegas!inner(id, slug, nombre, municipio, provincia, pais, region),
       denominacion:denominaciones(slug, nombre, tipo),
       fuente:fuentes(nombre, url_base),
       imagenes(${IMAGE_FIELDS}),
       anadas(id, anio, grado, meses_crianza, notas_cata, maridaje, temp_servicio_min,
              temp_servicio_max, produccion_botellas, elaboracion, cata_vista, cata_nariz,
              cata_boca, updated_at, enlaces_ocultos,
              anada_variedades(porcentaje, variedad:variedades_uva(slug, nombre, color)),
              imagenes(${IMAGE_FIELDS}))`,
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`getVino(${slug}): ${error.message}`);
  if (!data) return null;
  const [delVino, deAnadas] = await Promise.all([
    procedenciaYResumenes("vino", [data.id], ocultosPorId([data])),
    procedenciaYResumenes("anada", data.anadas.map((a) => a.id), ocultosPorId(data.anadas)),
  ]);

  return {
    id: data.id,
    slug: data.slug,
    nombre: data.nombre,
    tipo: data.tipo,
    crianza: data.crianza,
    descripcion: data.descripcion,
    elaboracion: data.elaboracion,
    updated_at: data.updated_at,
    procedencia: delVino.procedencia.get(data.id) ?? {},
    bodega: data.bodega,
    denominacion: data.denominacion,
    fuente: data.fuente,
    imagenes: visibleImages(data.imagenes, "botella"),
    anadas: sortAnadas(
      data.anadas.map((a) => ({
        id: a.id,
        anio: a.anio,
        grado: a.grado,
        meses_crianza: a.meses_crianza,
        notas_cata: a.notas_cata,
        maridaje: a.maridaje,
        temp_servicio_min: a.temp_servicio_min,
        temp_servicio_max: a.temp_servicio_max,
        produccion_botellas: a.produccion_botellas,
        elaboracion: a.elaboracion,
        cata_vista: a.cata_vista,
        cata_nariz: a.cata_nariz,
        cata_boca: a.cata_boca,
        updated_at: a.updated_at,
        procedencia: deAnadas.procedencia.get(a.id) ?? {},
        resumenes: deAnadas.resumenes.get(a.id) ?? [],
        variedades: a.anada_variedades
          .flatMap((av) => (av.variedad ? [{ ...av.variedad, porcentaje: av.porcentaje }] : []))
          .sort(
            (x, y) =>
              (y.porcentaje ?? -1) - (x.porcentaje ?? -1) || x.nombre.localeCompare(y.nombre),
          ),
        imagenes: visibleImages(a.imagenes, "botella"),
      })),
    ),
  };
}

// Ofertas visibles de un vino (comparador de precios) con su historial. Visibles: tienda activa,
// sin ocultar por el admin ni por el comprobador de enlaces. Misma caché y etiquetas que la
// ficha: la invalidan los scrapers (revalidateTag) y las acciones del admin.
// Va por slug (no por id) para poder leerse a la vez que getVino.
export async function getOfertasVino(slug: string): Promise<Oferta[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `vino:${slug}`, OFERTAS_TAG);
  if (!isValidSlug(slug)) return [];

  const { data, error } = await createPublicClient()
    .from("ofertas")
    .select(
      `id, url, precio, formato_ml, disponible, visto_por_ultima_vez, anada_id,
       anada:anadas(anio),
       tienda:tiendas!inner(slug, nombre, web, logo_url, info_envio, afiliacion_plantilla, activa),
       historial_precios(precio, desde, hasta),
       vino:vinos!inner(slug)`,
    )
    .eq("vino.slug", slug)
    .eq("oculta_admin", false)
    .neq("estado_enlace", "oculto")
    .eq("tienda.activa", true);
  if (error) throw new Error(`getOfertasVino(${slug}): ${error.message}`);

  return data.map((o) => ({
    id: o.id,
    url: o.url,
    precio: Number(o.precio),
    formato_ml: o.formato_ml,
    disponible: o.disponible,
    visto_por_ultima_vez: o.visto_por_ultima_vez,
    anio: o.anada?.anio ?? null,
    con_anada: o.anada_id !== null,
    tienda: {
      slug: o.tienda.slug,
      nombre: o.tienda.nombre,
      web: o.tienda.web,
      logo_url: o.tienda.logo_url,
      info_envio: o.tienda.info_envio,
      afiliacion_plantilla: o.tienda.afiliacion_plantilla,
    },
    historial: o.historial_precios
      .map((h) => ({ precio: Number(h.precio), desde: h.desde, hasta: h.hasta }))
      .sort((x, y) => x.desde.localeCompare(y.desde)),
  }));
}

// Vinos de una bodega (todas las páginas; una bodega tiene como mucho unas decenas).
async function vinosDeBodega(bodegaSlug: string): Promise<VinoListItem[]> {
  const client = createPublicClient();
  const all: VinoListItem[] = [];
  const pageSize = 48;
  for (let page = 0; page < 20; page++) {
    const { data, error } = await client.rpc("listar_vinos", {
      bodega: bodegaSlug,
      orden: "nombre",
      limite: pageSize,
      desplazamiento: page * pageSize,
    });
    if (error) throw new Error(`listar_vinos(bodega=${bodegaSlug}): ${error.message}`);
    all.push(...data);
    if (data.length < pageSize || all.length >= (data[0]?.total ?? 0)) break;
  }
  return all;
}

export async function getOtrosVinos(
  bodegaSlug: string,
  excludeId: string,
  limit = 8,
): Promise<VinoListItem[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `bodega:${bodegaSlug}`);
  const { data, error } = await createPublicClient().rpc("listar_vinos", {
    bodega: bodegaSlug,
    orden: "novedad",
    limite: limit + 1,
  });
  if (error) throw new Error(`getOtrosVinos(${bodegaSlug}): ${error.message}`);
  return data.filter((v) => v.id !== excludeId).slice(0, limit);
}

const PREMIO_COLUMNAS = `id, anio, edicion, medalla, puntos, distincion, mencion, url,
  certamen:certamenes!inner(slug, nombre, tipo, escala_max, orden)`;

type FilaPremio = {
  id: string;
  anio: number | null;
  edicion: number | null;
  medalla: Premio["medalla"];
  puntos: number | string | null;
  distincion: string | null;
  mencion: string | null;
  url: string | null;
  certamen: Premio["certamen"];
  vino?: { slug: string; nombre: string };
};

function aPremio(f: FilaPremio): Premio {
  return { ...f, puntos: f.puntos === null ? null : Number(f.puntos) };
}

// Premios de un vino (la RLS ya oculta los que el admin ha ocultado).
export async function getPremiosVino(slug: string): Promise<Premio[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `vino:${slug}`, PREMIOS_TAG);
  if (!isValidSlug(slug)) return [];
  const { data, error } = await createPublicClient()
    .from("premios")
    .select(`${PREMIO_COLUMNAS}, vino:vinos!inner(slug)`)
    .eq("vino.slug", slug)
    .order("edicion", { ascending: false, nullsFirst: true });
  if (error) throw new Error(`getPremiosVino(${slug}): ${error.message}`);
  return (data as unknown as FilaPremio[]).map((f) => {
    const premio = aPremio(f);
    delete premio.vino;
    return premio;
  });
}

// Reseñas externas de un vino, de la más reciente a la más antigua y, en un mismo artículo, por añada (la RLS ya oculta las
// pendientes y las que el admin ha ocultado).
export async function getResenasVino(slug: string): Promise<ResenaExterna[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `vino:${slug}`, RESENAS_TAG);
  if (!isValidSlug(slug)) return [];
  const { data, error } = await createPublicClient()
    .from("resenas_externas")
    .select("id, medio, autor, titulo, anio, puntos, escala_max, extracto, url, fecha, vino:vinos!inner(slug)")
    .eq("vino.slug", slug)
    .order("fecha", { ascending: false, nullsFirst: false })
    .order("anio", { ascending: false, nullsFirst: false })
    .limit(50);
  if (error) throw new Error(`getResenasVino(${slug}): ${error.message}`);
  return data.map((r) => ({
    id: r.id,
    medio: r.medio,
    autor: r.autor,
    titulo: r.titulo,
    anio: r.anio,
    puntos: r.puntos === null ? null : Number(r.puntos),
    escala_max: r.escala_max,
    extracto: r.extracto,
    url: r.url,
    fecha: r.fecha,
  }));
}

// Premios de los vinos de una bodega (con el vino premiado). Una bodega tiene a lo sumo unos cientos.
export async function getPremiosBodega(slug: string): Promise<Premio[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `bodega:${slug}`, PREMIOS_TAG);
  if (!isValidSlug(slug)) return [];
  const db = createPublicClient();
  // Primero el id y luego los premios por vinos.bodega_id: filtrar por el slug a través de dos
  // embebidos (premios → vinos → bodegas) hacía que PostgREST recorriera todos los premios y, en
  // bodegas con muchos (Matarromera, Emina, Nabal, Cruz de Alba), superaba el tiempo de espera.
  const { data: bodega, error: errBodega } = await db.from("bodegas").select("id").eq("slug", slug).maybeSingle();
  if (errBodega) throw new Error(`getPremiosBodega(${slug}): ${errBodega.message}`);
  if (!bodega) return [];
  const { data, error } = await db
    .from("premios")
    .select(`${PREMIO_COLUMNAS}, vino:vinos!inner(slug, nombre)`)
    .eq("vino.bodega_id", bodega.id)
    .order("edicion", { ascending: false, nullsFirst: true })
    .limit(500);
  if (error) throw new Error(`getPremiosBodega(${slug}): ${error.message}`);
  return (data as unknown as (FilaPremio & { vino: { slug: string; nombre: string } })[]).map(
    ({ vino: { slug: vs, nombre }, ...f }) => ({ ...aPremio(f), vino: { slug: vs, nombre } }),
  );
}

export async function getBodega(slug: string): Promise<BodegaFicha | null> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `bodega:${slug}`);
  if (!isValidSlug(slug)) return null;

  // Los vinos solo dependen del slug: se piden a la vez que la ficha.
  const vinosP = vinosDeBodega(slug);
  vinosP.catch(() => {}); // si la ficha falla antes, que no quede un rechazo sin tratar
  const { data, error } = await createPublicClient()
    .from("bodegas")
    .select(
      `id, slug, nombre, descripcion, direccion, codigo_postal, municipio, provincia, comunidad, pais, region,
       web, telefono, email, redes, anio_fundacion, hectareas, estado, historia,
       enoturismo_web, enoturismo_email, enoturismo_telefono, updated_at, enlaces_ocultos,
       servicios_bodega(id, tipo, titulo, descripcion, precio_desde, duracion_minutos, idiomas,
                        horario, url_reserva, activo, enlaces_ocultos),
       fuente:fuentes(nombre, url_base),
       bodega_denominaciones(principal, denominacion:denominaciones(slug, nombre, tipo)),
       bodega_nombres(tipo, nombre),
       grupo_id,
       imagenes(${IMAGE_FIELDS})`,
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`getBodega(${slug}): ${error.message}`);
  if (!data) return null;
  const ocultas = new Set(data.enlaces_ocultos ?? []);
  const [extra, sedes, grupo] = await Promise.all([
    procedenciaYResumenes("bodega", [data.id], ocultosPorId([data])),
    sedesDeBodega(data.id),
    grupoDeBodega(data.id, data.grupo_id),
  ]);
  const servicios: ServicioBodega[] = data.servicios_bodega
    .filter((s) => s.activo)
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.titulo.localeCompare(b.titulo))
    .map((s) => ({
      id: s.id,
      tipo: s.tipo,
      titulo: s.titulo,
      descripcion: s.descripcion,
      precio_desde: s.precio_desde,
      duracion_minutos: s.duracion_minutos,
      idiomas: s.idiomas,
      horario: s.horario,
      url_reserva: visible(s.url_reserva, new Set(s.enlaces_ocultos ?? [])),
    }));

  const denominaciones: DenominacionRef[] = [...data.bodega_denominaciones]
    .sort(
      (a, b) =>
        Number(b.principal) - Number(a.principal) ||
        a.denominacion.nombre.localeCompare(b.denominacion.nombre),
    )
    .map((bd) => bd.denominacion);

  return {
    id: data.id,
    slug: data.slug,
    nombre: data.nombre,
    descripcion: data.descripcion,
    direccion: data.direccion,
    codigo_postal: data.codigo_postal,
    municipio: data.municipio,
    provincia: data.provincia,
    comunidad: data.comunidad,
    pais: data.pais,
    region: data.region,
    web: visible(data.web, ocultas),
    telefono: data.telefono,
    email: data.email,
    redes: data.redes,
    anio_fundacion: data.anio_fundacion,
    hectareas: data.hectareas,
    estado: data.estado,
    historia: data.historia,
    enoturismo_web: visible(data.enoturismo_web, ocultas),
    enoturismo_email: data.enoturismo_email,
    enoturismo_telefono: data.enoturismo_telefono,
    servicios,
    // Las marcas no: solo cómo publican la bodega otras fuentes.
    otros_nombres: otrosNombres(
      data.nombre,
      data.bodega_nombres.filter((n) => n.tipo === "nombre").map((n) => n.nombre).sort(),
    ),
    procedencia: extra.procedencia.get(data.id) ?? {},
    resumenes: extra.resumenes.get(data.id) ?? [],
    sedes,
    grupo,
    updated_at: data.updated_at,
    fuente: data.fuente,
    denominaciones,
    imagenes: visibleImages(data.imagenes, "bodega"),
    vinos: await vinosP,
  };
}

// Sedes de la bodega según los consejos. Con una sola no aporta nada a la ficha.
async function sedesDeBodega(id: string): Promise<SedeBodega[]> {
  const { data, error } = await createPublicClient().rpc("sedes_de_bodegas", { p_bodegas: [id] });
  if (error) {
    if (error.code === "PGRST202") return []; // migración aún no aplicada
    throw new Error(`sedes_de_bodegas(${id}): ${error.message}`);
  }
  if (data.length < 2) return [];
  return data.map((f) => ({
    municipio: f.municipio,
    provincia: f.provincia,
    direccion: f.direccion,
    codigo_postal: f.codigo_postal,
    lat: f.lat,
    lng: f.lng,
    denominacion:
      f.denominacion_slug && f.denominacion_nombre
        ? ({ slug: f.denominacion_slug, nombre: f.denominacion_nombre, tipo: f.denominacion_tipo } as DenominacionRef)
        : null,
    principal: f.principal,
  }));
}

async function grupoDeBodega(id: string, grupoId: string | null): Promise<BodegaFicha["grupo"]> {
  if (!grupoId) return [];
  const { data, error } = await createPublicClient()
    .from("bodegas")
    .select("slug, nombre, municipio")
    .eq("grupo_id", grupoId)
    .neq("id", id)
    .order("nombre")
    .limit(50);
  if (error) throw new Error(`grupoDeBodega(${id}): ${error.message}`);
  return data;
}

export type Paged<T> = { items: T[]; total: number };

export async function listarVinos(filters: SearchFilters): Promise<Paged<VinoListItem>> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient().rpc(
    "listar_vinos",
    toListarVinosArgs(filters, PAGE_SIZE),
  );
  if (error) throw new Error(`listar_vinos: ${error.message}`);
  return { items: data, total: data[0]?.total ?? 0 };
}

export async function listarBodegas(filters: SearchFilters): Promise<Paged<BodegaListItem>> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient().rpc(
    "listar_bodegas",
    toListarBodegasArgs(filters, PAGE_SIZE),
  );
  if (error) throw new Error(`listar_bodegas: ${error.message}`);
  return { items: data, total: data[0]?.total ?? 0 };
}

// Recuento de cada pestaña (vinos | bodegas) para la cabecera de resultados.
export async function contarResultados(
  filters: SearchFilters,
): Promise<{ vinos: number; bodegas: number }> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const client = createPublicClient();
  const one = { ...filters, pagina: 1 };
  const [vinos, bodegas] = await Promise.all([
    client.rpc("listar_vinos", { ...toListarVinosArgs(one, 1) }),
    client.rpc("listar_bodegas", { ...toListarBodegasArgs(one, 1) }),
  ]);
  if (vinos.error) throw new Error(`listar_vinos: ${vinos.error.message}`);
  if (bodegas.error) throw new Error(`listar_bodegas: ${bodegas.error.message}`);
  return { vinos: vinos.data[0]?.total ?? 0, bodegas: bodegas.data[0]?.total ?? 0 };
}

export async function getOpcionesFiltro(): Promise<FilterOption[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG);
  // PostgREST corta en 1.000 filas (y solo las bodegas ya pasan de mil): se lee en
  // páginas; la función devuelve un orden estable.
  const client = createPublicClient();
  const out: FilterOption[] = [];
  for (let from = 0; ; from += OPCIONES_PAGINA) {
    const { data, error } = await client
      .rpc("opciones_filtro_vinos")
      .range(from, from + OPCIONES_PAGINA - 1);
    if (error) throw new Error(`opciones_filtro_vinos: ${error.message}`);
    out.push(...data);
    if (data.length < OPCIONES_PAGINA || from >= 20 * OPCIONES_PAGINA) return out;
  }
}

const OPCIONES_PAGINA = 1000;

// ¿Hay algo en el catálogo? Para distinguir "sin resultados" de "catálogo vacío".
export async function catalogoVacio(): Promise<boolean> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG);
  const client = createPublicClient();
  const [vinos, bodegas] = await Promise.all([
    client.from("vinos").select("id", { count: "exact", head: true }),
    client.from("bodegas").select("id", { count: "exact", head: true }),
  ]);
  if (vinos.error) throw new Error(`catalogoVacio: ${vinos.error.message}`);
  if (bodegas.error) throw new Error(`catalogoVacio: ${bodegas.error.message}`);
  return (vinos.count ?? 0) + (bodegas.count ?? 0) === 0;
}

export async function buscarCatalogo(q: string, limite = 5): Promise<SearchSuggestion[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient().rpc("buscar_catalogo", { q, limite });
  if (error) throw new Error(`buscar_catalogo: ${error.message}`);
  return data;
}

// Todas las bodegas con ubicación para el mapa (~900 puntos, una respuesta).
// Si la RPC aún no existe (migración sin aplicar), el mapa sale vacío en vez de romper.
export async function getMapaBodegas(): Promise<BodegaMapa[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, "mapa");
  // PostgREST corta en 1.000 filas: se pide por páginas (ya hay más de 1.400 puntos).
  const PAGINA = 1000;
  const todas: BodegaMapa[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await createPublicClient()
      .rpc("mapa_bodegas")
      .order("id")
      .range(desde, desde + PAGINA - 1);
    if (error) {
      if (error.code === "PGRST202") return [];
      throw new Error(`mapa_bodegas: ${error.message}`);
    }
    todas.push(...data);
    if (data.length < PAGINA || desde > 20_000) break;
  }
  return todas;
}

// Censo por provincia (52 filas y la de «sin provincia»).
export async function getProvincias(): Promise<ProvinciaResumen[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, "provincias");
  const { data, error } = await createPublicClient().rpc("resumen_provincias");
  if (error) throw new Error(`resumen_provincias: ${error.message}`);
  return data;
}

export async function getProvincia(slug: string): Promise<ProvinciaDetalle | null> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `provincia:${slug}`);
  if (!isValidSlug(slug)) return null;
  const { data, error } = await createPublicClient().rpc("detalle_provincia", { p_slug: slug });
  if (error) throw new Error(`detalle_provincia(${slug}): ${error.message}`);
  return (data as ProvinciaDetalle | null) ?? null;
}

// «Precio por botella» de la ficha de bodega (ofertas disponibles de 75 cl).
export async function getPrecioBotella(bodegaId: string): Promise<PrecioBotella | null> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `precio-bodega:${bodegaId}`);
  const { data, error } = await createPublicClient().rpc("precio_botella_bodega", { p_bodega: bodegaId });
  if (error) {
    if (error.code === "PGRST202") return null;
    throw new Error(`precio_botella_bodega: ${error.message}`);
  }
  const fila = data?.[0];
  return fila && fila.precio_min != null ? fila : null;
}

// Índice de D.O. con sus recuentos (≈150 filas).
export async function getDenominaciones(): Promise<DenominacionResumen[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, "denominaciones");
  const { data, error } = await createPublicClient().rpc("resumen_denominaciones");
  if (error) throw new Error(`resumen_denominaciones: ${error.message}`);
  return data;
}

export async function getDenominacion(slug: string): Promise<DenominacionDetalle | null> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `denominacion:${slug}`);
  if (!isValidSlug(slug)) return null;
  const { data, error } = await createPublicClient().rpc("detalle_denominacion", { p_slug: slug });
  if (error) throw new Error(`detalle_denominacion(${slug}): ${error.message}`);
  return (data as DenominacionDetalle | null) ?? null;
}

// Índice de variedades de uva con el número de vinos que las llevan (≈60 filas).
export async function getVariedades(): Promise<VariedadResumen[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, "variedades");
  const { data, error } = await createPublicClient().rpc("resumen_variedades");
  if (error) throw new Error(`resumen_variedades: ${error.message}`);
  return data;
}

export async function getVariedad(slug: string): Promise<VariedadDetalle | null> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG, `variedad:${slug}`);
  if (!isValidSlug(slug)) return null;
  const { data, error } = await createPublicClient().rpc("detalle_variedad", { p_slug: slug });
  if (error) throw new Error(`detalle_variedad(${slug}): ${error.message}`);
  return (data as VariedadDetalle | null) ?? null;
}

// Muestra de vinos o bodegas para una página de D.O. o de uva (la lista completa va al buscador).
export async function getMuestraVinos(
  filtro: { denominacion?: string; variedad?: string },
  limite = 8,
): Promise<Paged<VinoListItem>> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG);
  const slug = filtro.denominacion ?? filtro.variedad;
  if (!slug || !isValidSlug(slug)) return { items: [], total: 0 };
  const { data, error } = await createPublicClient().rpc("listar_vinos", {
    ...(filtro.denominacion ? { denominaciones: [filtro.denominacion] } : {}),
    ...(filtro.variedad ? { variedades: [filtro.variedad] } : {}),
    orden: "novedad",
    limite,
  });
  if (error) throw new Error(`listar_vinos(muestra): ${error.message}`);
  return { items: data, total: data[0]?.total ?? 0 };
}

export async function getMuestraBodegas(denominacion: string, limite = 6): Promise<BodegaListItem[]> {
  "use cache";
  cacheLife("catalogo");
  cacheTag(CATALOG_TAG);
  if (!isValidSlug(denominacion)) return [];
  const { data, error } = await createPublicClient().rpc("listar_bodegas", { denominacion, limite });
  if (error) throw new Error(`listar_bodegas(muestra): ${error.message}`);
  return data;
}
