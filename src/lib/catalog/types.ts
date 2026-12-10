import type { Database, Enums } from "@/lib/supabase/database.types";

// Tipos del catálogo para la interfaz. Las funciones RPC de
// supabase/migrations/20261108090000_catalogo_lectura.sql se tipan aquí hasta
// que se regenere database.types.ts (npm run db:types); después la
// intersección de CatalogDatabase sigue siendo válida y puede simplificarse.

export type TipoVino = Enums<"tipo_vino">;
export type CrianzaVino = Enums<"crianza_vino">;
export type TipoDenominacion = Enums<"tipo_denominacion">;
export type ColorUva = Enums<"color_uva">;
export type TipoServicio = Enums<"tipo_servicio">;

export type ListarVinosArgs = {
  q?: string;
  tipos?: TipoVino[];
  crianzas?: CrianzaVino[];
  denominaciones?: string[];
  variedades?: string[];
  anio?: number;
  sin_anada?: boolean;
  bodega?: string;
  orden?: string;
  limite?: number;
  desplazamiento?: number;
  // Precio «desde» (75 cl) en euros.
  precio_min?: number;
  precio_max?: number;
  // Slug de tienda o 'directa' (tiendas online de bodegas).
  tienda?: string;
  // Puntuación mínima en escala de 100.
  puntos_min?: number;
  medalla?: "cualquiera" | "oro";
  // Código ISO del país de la bodega o 'fuera' (fuera de España).
  pais?: string;
};

export type VinoListItem = {
  id: string;
  slug: string;
  nombre: string;
  tipo: TipoVino;
  crianza: CrianzaVino | null;
  bodega_slug: string;
  bodega_nombre: string;
  denominacion_slug: string | null;
  denominacion_nombre: string | null;
  // Años de las añadas, de más reciente a más antigua; null = sin añada.
  anios: Array<number | null> | null;
  imagen_url: string | null;
  imagen_alt: string | null;
  relevancia: number | null;
  total: number;
  // Oferta visible y disponible más barata en 75 cl (null = sin ofertas).
  precio_desde: number | null;
  // País (ISO 3166-1 alfa-2) y región de la bodega; recomendaciones_vinos no los da.
  bodega_pais?: string | null;
  bodega_region?: string | null;
};

export type ListarBodegasArgs = {
  q?: string;
  denominacion?: string;
  limite?: number;
  desplazamiento?: number;
  servicios?: TipoServicio[];
  pais?: string;
};

export type BodegaListItem = {
  id: string;
  slug: string;
  nombre: string;
  municipio: string | null;
  provincia: string | null;
  denominacion_nombre: string | null;
  num_vinos: number;
  imagen_url: string | null;
  imagen_alt: string | null;
  // Qué es la imagen: foto propia de la bodega o del viñedo, o la botella de uno de sus vinos (respaldo).
  imagen_tipo: "bodega" | "vinedo" | "botella" | null;
  relevancia: number | null;
  total: number;
  pais_iso: string;
  region: string | null;
};

export type SearchSuggestion = {
  entidad: "vino" | "bodega";
  id: string;
  slug: string;
  nombre: string;
  subtitulo: string | null;
  tipo_vino: TipoVino | null;
  relevancia: number;
};

export type FilterOption = {
  grupo: "denominacion" | "variedad" | "anio" | "bodega" | "tienda" | "pais";
  valor: string;
  etiqueta: string;
  num: number;
};

// Punto del mapa de bodegas (RPC mapa_bodegas, migración 20261112180000).
//   precision: 'exacta' (oficial o POI de OSM), 'portal', 'calle' o 'municipio' (centroide).
export type PrecisionUbicacion = "exacta" | "portal" | "calle" | "municipio";
export type BodegaMapa = {
  id: string;
  slug: string;
  nombre: string;
  municipio: string | null;
  provincia: string | null;
  lat: number;
  lng: number;
  precision: PrecisionUbicacion;
  origen: "oficial" | "osm";
  /** Slugs de sus D.O. (la principal primero). */
  denominaciones: string[];
  provincia_slug: string | null;
  tipos: TipoVino[];
  /** Botella de 75 cl más barata y más cara en las ofertas disponibles (€). */
  precio_min: number | null;
  precio_max: number | null;
  enoturismo: boolean;
};

export type ProvinciaResumen = {
  /** null: la fila de las bodegas españolas sin provincia conocida. */
  codigo: string | null;
  nombre: string | null;
  slug: string | null;
  comunidad: string | null;
  num_bodegas: number;
  num_con_ubicacion: number;
  num_vinos: number;
};

export type ProvinciaDetalle = {
  codigo: string;
  nombre: string;
  slug: string;
  comunidad: string;
  num_bodegas: number;
  num_con_ubicacion: number;
  num_vinos: number;
  total_espana: number;
  denominaciones: { slug: string; nombre: string; tipo: TipoDenominacion; num: number }[];
  tipos: RecuentoTipo[];
  bodegas: { slug: string; nombre: string; municipio: string | null; denominacion: string | null; num_vinos: number }[];
};

export type PrecioBotella = { precio_min: number | null; precio_max: number | null; num_ofertas: number };

type CatalogFunctions = {
  mapa_bodegas: { Args: never; Returns: BodegaMapa[] };
  resumen_provincias: { Args: never; Returns: ProvinciaResumen[] };
  detalle_provincia: { Args: { p_slug: string }; Returns: ProvinciaDetalle | null };
  precio_botella_bodega: { Args: { p_bodega: string }; Returns: PrecioBotella[] };
  sedes_de_bodegas: { Args: { p_bodegas: string[] }; Returns: FilaSede[] };
  buscar_catalogo: {
    Args: { q: string; limite?: number };
    Returns: SearchSuggestion[];
  };
  listar_vinos: { Args: ListarVinosArgs; Returns: VinoListItem[] };
  listar_bodegas: { Args: ListarBodegasArgs; Returns: BodegaListItem[] };
  opciones_filtro_vinos: { Args: never; Returns: FilterOption[] };
};

type PublicSchema = Database["public"];

export type CatalogDatabase = Omit<Database, "public"> & {
  public: Omit<PublicSchema, "Functions"> & {
    Functions: PublicSchema["Functions"] & CatalogFunctions;
  };
};

// --- Fichas ---------------------------------------------------------------

export type CatalogImage = {
  url: string;
  alt: string | null;
  atribucion: string | null;
};

export type Fuente = { nombre: string; url_base: string } | null;

export type OrigenDato = Enums<"origen_dato">;

// De dónde sale el valor vigente de un campo (procedencia_campos), para la
// atribución por bloque en las fichas.
export type ProcedenciaCampo = {
  origen: OrigenDato;
  fuente: Fuente;
  url: string | null;
  observado_en: string;
};
export type Procedencias = Record<string, ProcedenciaCampo>;

// Resúmenes propios generados a partir de hechos (es/en), con sus fuentes.
export type Resumen = { campo: string; idioma: "es" | "en"; texto: string; fuentes: NonNullable<Fuente>[] };

export type ServicioBodega = {
  id: string;
  tipo: Enums<"tipo_servicio">;
  titulo: string;
  descripcion: string | null;
  precio_desde: number | null;
  duracion_minutos: number | null;
  idiomas: string[];
  horario: string | null;
  url_reserva: string | null;
};

export type DenominacionRef = { slug: string; nombre: string; tipo: TipoDenominacion };

export type AnadaVariedad = {
  slug: string;
  nombre: string;
  color: ColorUva | null;
  porcentaje: number | null;
};

export type Anada = {
  id: string;
  anio: number | null;
  grado: number | null;
  meses_crianza: number | null;
  notas_cata: string | null;
  maridaje: string | null;
  temp_servicio_min: number | null;
  temp_servicio_max: number | null;
  produccion_botellas: number | null;
  elaboracion: string | null;
  cata_vista: string | null;
  cata_nariz: string | null;
  cata_boca: string | null;
  updated_at: string;
  variedades: AnadaVariedad[];
  imagenes: CatalogImage[];
  procedencia: Procedencias;
  resumenes: Resumen[];
};

export type VinoFicha = {
  id: string;
  slug: string;
  nombre: string;
  tipo: TipoVino;
  crianza: CrianzaVino | null;
  descripcion: string | null;
  elaboracion: string | null;
  updated_at: string;
  procedencia: Procedencias;
  bodega: {
    id: string;
    slug: string;
    nombre: string;
    municipio: string | null;
    provincia: string | null;
    pais: string;
    region: string | null;
  };
  denominacion: DenominacionRef | null;
  fuente: Fuente;
  imagenes: CatalogImage[];
  // Ordenadas de más reciente a más antigua; "sin añada" al final.
  anadas: Anada[];
};

export type SedeBodega = {
  municipio: string;
  provincia: string | null;
  direccion: string | null;
  codigo_postal: string | null;
  lat: number | null;
  lng: number | null;
  denominacion: DenominacionRef | null;
  principal: boolean;
};

export type FilaSede = {
  bodega_id: string;
  municipio: string;
  provincia: string | null;
  direccion: string | null;
  codigo_postal: string | null;
  lat: number | null;
  lng: number | null;
  denominacion_slug: string | null;
  denominacion_nombre: string | null;
  denominacion_tipo: string | null;
  principal: boolean;
};

export type BodegaFicha = {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  direccion: string | null;
  codigo_postal: string | null;
  municipio: string | null;
  provincia: string | null;
  comunidad: string | null;
  pais: string;
  region: string | null;
  web: string | null;
  telefono: string | null;
  email: string | null;
  redes: unknown;
  anio_fundacion: number | null;
  hectareas: number | null;
  estado: Enums<"estado_bodega">;
  historia: string | null;
  enoturismo_web: string | null;
  enoturismo_email: string | null;
  enoturismo_telefono: string | null;
  servicios: ServicioBodega[];
  // Otros nombres con que la publican las fuentes (razón social, consejo regulador).
  otros_nombres: string[];
  // Instalaciones que publican los consejos (una por municipio); vacío si solo hay una.
  sedes: SedeBodega[];
  // Otras bodegas del mismo grupo (mismo dominio web o asignadas por el admin).
  grupo: { slug: string; nombre: string; municipio: string | null }[];
  procedencia: Procedencias;
  resumenes: Resumen[];
  updated_at: string;
  fuente: Fuente;
  // La principal primero.
  denominaciones: DenominacionRef[];
  imagenes: CatalogImage[];
  vinos: VinoListItem[];
};

// --- Comparador de precios --------------------------------------------------

export type TramoPrecio = { precio: number; desde: string; hasta: string | null };

export type Oferta = {
  id: string;
  url: string;
  precio: number;
  formato_ml: number;
  /** Botellas por unidad de venta: 1 = botella suelta; 6 = caja de 6 (va aparte del comparador). */
  unidades: number;
  disponible: boolean;
  visto_por_ultima_vez: string;
  anio: number | null; // añada de la oferta (null = sin añada en la tienda)
  con_anada: boolean; // false = la tienda no indica la añada
  tienda: {
    slug: string;
    nombre: string;
    web: string;
    logo_url: string | null;
    info_envio: string | null;
    afiliacion_plantilla: string | null;
  };
  historial: TramoPrecio[];
};

export type PuntoPrecio = { fecha: string; precio: number };

export type Medalla = "gran_oro" | "oro" | "plata" | "bronce";

// Premio de un certamen (guía o concurso) a un vino; anio = añada premiada.
export type Premio = {
  id: string;
  anio: number | null;
  /** Año de la edición; null en puntos citados por una tienda (no la dicen). */
  edicion: number | null;
  medalla: Medalla | null;
  puntos: number | null;
  distincion: string | null;
  mencion: string | null;
  url: string | null;
  certamen: { slug: string; nombre: string; tipo: "guia" | "concurso"; escala_max: number | null; orden: number };
  // Solo en las listas de bodega: el vino premiado.
  vino?: { slug: string; nombre: string };
};

// Reseñas externas (resenas_externas): crítica publicada en otro medio, solo hechos y enlace.
export type ResenaExterna = {
  id: string;
  medio: string;
  autor: string | null;
  titulo: string | null;
  anio: number | null;
  puntos: number | null;
  escala_max: number | null;
  extracto: string | null;
  url: string;
  /** AAAA-MM-DD. */
  fecha: string | null;
};

// Páginas de D.O. y de uva (resumen_denominaciones, detalle_denominacion,
// resumen_variedades y detalle_variedad).
export type RecuentoTipo = { tipo: TipoVino; num: number };

export type DenominacionResumen = DenominacionRef & {
  comunidad: string | null;
  num_bodegas: number;
  num_vinos: number;
};

export type DenominacionDetalle = DenominacionResumen & {
  descripcion: string | null;
  web: string | null;
  num_premiados: number;
  tipos: RecuentoTipo[];
  variedades: { slug: string; nombre: string; color: ColorUva | null; num: number }[];
};

export type VariedadResumen = {
  slug: string;
  nombre: string;
  color: ColorUva | null;
  sinonimos: string[];
  num_vinos: number;
};

export type VariedadDetalle = VariedadResumen & {
  num_bodegas: number;
  tipos: RecuentoTipo[];
  denominaciones: (DenominacionRef & { num: number })[];
};
