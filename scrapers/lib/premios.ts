// Premios y puntuaciones (migración 20261127183538_premios): emparejamiento de un premio leído
// de un certamen con un vino del catálogo, y guardado idempotente en `premios` + `registros_fuente`.
//
// Crea el vino cuando la bodega es inequívoca (vinculada por el emparejador de bodegas), el tipo se
// conoce y no hay ningún vino parecido en ella; si no, el registro queda 'pendiente' y se reintenta
// en cada ejecución (el listado se relee entero). Va a la cola de revisión del admin cuando hay una
// bodega clara y vinos parecidos dentro de ella.
//
// Bodegas: solo las crea un premio destacado (gran oro: Platinum, Best in Show, trofeos, Gran Oro)
// cuando el certamen lo permite (`crearBodegas`) y no hay ninguna bodega parecida, en España o fuera.
// Fuera de España, además, solo un premio destacado da de alta un vino: el catálogo recoge los
// vinos extranjeros de renombre, no todo lo que se presenta a un concurso.
import {
  EmparejadorBodegas, MARGEN_BODEGA, UMBRAL_REVISION, type BodegaCatalogo, type CandidatoBodega, type SupresionBodega,
} from "../emparejamiento/entidades.ts";
import { claveVino, EmparejadorVinos, nombresDe, type SupresionVino, type VinoCatalogo } from "../emparejamiento/vinos.ts";
import { decisionAdmin, type EstadoAdminRegistro } from "./consolidacion/supresiones.ts";
import { crianzaDe } from "../fuentes/consejos/comun/vinos.ts";
import { insertarConSlug } from "./consolidacion/slug.ts";
import { sinError, type ClienteDb } from "./db.ts";
import type { Contadores } from "./ejecucion.ts";
import type { Log } from "./log.ts";
import { capitalizarSiMayusculas, claveTexto, limpiarEspacios, quitarTildes, slugify } from "./texto.ts";

export type Medalla = "gran_oro" | "oro" | "plata" | "bronce";
type TipoVino = VinoCatalogo["tipo"];

/** Un premio tal como lo da el certamen, ya normalizado. */
export interface PremioLeido {
  /** Único dentro del certamen (y estable entre ejecuciones). */
  idExterno: string;
  url: string | null;
  /** Nombre del vino sin la añada. */
  nombre: string;
  anio: number | null;
  edicion: number;
  medalla: Medalla | null;
  puntos: number | null;
  distincion: string | null;
  mencion: string | null;
  productor: string | null;
  denominacion: string | null;
  tipo: TipoVino;
  /** País del vino (ISO 3166-1 alfa-2); sin él, España. */
  pais?: string | null;
  /** Región vitícola tal como la da el certamen (para la bodega que se cree). */
  region?: string | null;
  /** Distinción destacada aunque no sea una medalla (p. ej. estar en el Top 100 de Wine Spectator). */
  destacado?: boolean;
  /** Lo leído tal cual (para registros_fuente.datos). */
  crudo: Record<string, unknown>;
}

export interface VinoPremiable extends VinoCatalogo {
  /** Nombre de su D.O. (para el emparejamiento sin bodega). */
  denominacion: string | null;
}

/** Vino a crear para un premio (estado «crear»). */
export interface VinoNuevo {
  nombre: string;
  tipo: NonNullable<TipoVino>;
  crianza: VinoCatalogo["crianza"];
}

/** Bodega a crear antes que el vino (estado «crear» sin `bodegaId`). */
export interface BodegaNueva {
  nombre: string;
  pais: string;
  region: string | null;
}

export interface ResultadoPremio {
  estado: "emparejado" | "crear" | "revision" | "pendiente";
  vinoId: string | null;
  bodegaId: string | null;
  confianza: number;
  motivo: string;
  candidatos: CandidatoBodega[];
  vinos: { id: string; nombre: string; puntuacion: number }[];
  /** Solo con estado «crear»: el vino que se dará de alta en `bodegaId`. */
  nuevo?: VinoNuevo;
  /** Estado «crear» con una bodega que aún no existe: se crea primero. */
  nuevaBodega?: BodegaNueva;
}

/** Premio destacado: la distinción más alta del certamen (gran oro y equivalentes). */
export function premioDestacado(p: Pick<PremioLeido, "medalla" | "destacado">): boolean {
  return p.medalla === "gran_oro" || p.destacado === true;
}

export function paisDe(p: Pick<PremioLeido, "pais">): string {
  return (p.pais ?? "ES").toUpperCase();
}

// Formas jurídicas que los certámenes ponen en el nombre del productor («SCEA La Renardière»,
// «SARL Diogène Tissier & Fils», «Sa Château Roquegrave»): no forman parte del nombre comercial.
const FORMA_JURIDICA = String.raw`(?:SCEA|SCEV|SCA|SCI|SC|EARL|GAEC|SARL|SAS|SASU|SA|SNC|SDE|SLU|SL|S\.L\.U?\.?|S\.A\.?|S\.C\.?|SCN|EURL|S\.?A\.?S\.?|S\.?A\.?R\.?L\.?|Soci[eé]t[eé](?: Civile)?(?: d'Exploitation)?|GmbH(?: & Co\.? KG)?|KG|AG|S\.?r\.?l\.?|S\.?p\.?A\.?|Soc\.? Agr\.?|Società Agricola|Lda\.?|Ltda\.?|Ltd\.?|LLC|Inc\.?|Pty Ltd)`;
const FORMA_INICIO = new RegExp(`^${FORMA_JURIDICA}\\s+(?:(?:de|du|des)\\s+(?=\\p{Lu}))?`, "iu");
const FORMA_FINAL = new RegExp(`,?\\s+${FORMA_JURIDICA}$`, "iu");
const FORMA_MEDIO = new RegExp(`\\s+(?:SCEA|SCEV|EARL|GAEC|SARL|SAS|SDE)\\s+`, "u");

/** Quita formas jurídicas del principio y del final (y la parte « - EARL …» tras un guion). */
export function sinFormaJuridica(nombre: string): string {
  let n = limpiarEspacios(nombre);
  const partes = n.split(/\s+[-–]\s+/);
  if (partes.length > 1 && partes.slice(1).some((p) => FORMA_INICIO.test(p))) n = partes[0]!;
  const quitar = (re: RegExp) => {
    const sin = n.replace(re, re === FORMA_MEDIO ? " " : "").trim();
    if (claveTexto(sin).length >= 3) n = sin;
  };
  quitar(FORMA_INICIO);
  quitar(FORMA_FINAL);
  quitar(FORMA_MEDIO);
  return n;
}

/** Nombre con el que se crea la bodega: el productor del certamen, sin forma jurídica ni mayúsculas sostenidas. */
export function nombreBodegaNueva(productor: string): string {
  const n = capitalizarSiMayusculas(sinFormaJuridica(productor));
  return n.charAt(0).toUpperCase() + n.slice(1);
}

const ANIO_FINAL = /\s+((?:19[5-9]|20[0-4])\d)\s*$/;

/** «Salvueros 2025» → { nombre: «Salvueros», anio: 2025 }; «Bertola Cream 12 Años» → sin añada. */
export function separarAnada(titulo: string): { nombre: string; anio: number | null } {
  const t = limpiarEspacios(titulo);
  const m = t.match(ANIO_FINAL);
  if (!m) return { nombre: t, anio: null };
  return { nombre: t.slice(0, m.index).trim(), anio: Number(m[1]) };
}

/** Tipo de vino que dice el propio nombre o la categoría del certamen (null si no lo dice). */
export function tipoDeNombre(nombre: string, categoria: string | null = null): TipoVino {
  const t = ` ${quitarTildes(`${nombre} ${categoria ?? ""}`).toLowerCase()} `;
  if (/ (espumoso|brut|cava|ancestral|sparkling) /.test(t)) return "espumoso";
  if (/ (generoso|fino|manzanilla|amontillado|oloroso|palo cortado|cream|pedro ximenez|px) /.test(t)) return "generoso";
  if (/ (rosado|rose|clarete) /.test(t)) return "rosado";
  if (/ (blanco|white|blanc) /.test(t)) return "blanco";
  if (/ (tinto|red) /.test(t)) return "tinto";
  return null;
}

/** Clave de D.O. comparable: «Rioja DOCa», «D.O. Rioja» y «Rioja» → «rioja». */
export function claveDenominacion(nombre: string | null | undefined): string {
  if (!nombre) return "";
  return claveTexto(nombre)
    .replace(/\b(d ?o ?ca|d ?o ?p|d ?o ?q|d ?o|vino de la tierra( de)?|vt|igp|vinos de pago|vino de pago|pago)\b/g, " ")
    .replace(/\b(gran reserva|reserva|guarda superior|de paraje calificado)\b/g, " ") // «Cava Gran Reserva»
    .replace(/\s+/g, " ")
    .trim();
}

function mismaDenominacion(a: string | null, b: string | null): boolean {
  const x = claveDenominacion(a);
  const y = claveDenominacion(b);
  if (!x || !y) return false;
  return x === y || (x.length >= 4 && y.includes(x)) || (y.length >= 4 && x.includes(y));
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** Desalcoholizados («LIX 0% Sparkling», «Cordon Negro 0,0%»): no se crean como vinos. */
const SIN_ALCOHOL = /(^|\s)0(?:[.,]0)?\s?%|sin alcohol|alcohol[ -]free|non[ -]alcoholic/i;
const PALABRAS_TIPO = new Set(["tinto", "blanco", "rosado", "rose", "clarete"]);

export class EmparejadorPremios {
  private bodegas: EmparejadorBodegas;
  private vinos: EmparejadorVinos;
  private porCanon = new Map<string, VinoPremiable[]>();
  private bodegaDe = new Map<string, string>();
  private tipoDe = new Map<string, TipoVino>();
  private paisBodega = new Map<string, string>();
  private crearBodegas: boolean;

  constructor(
    bodegas: BodegaCatalogo[],
    vinos: VinoPremiable[],
    supresiones: { bodegas?: SupresionBodega[]; vinos?: SupresionVino[] } = {},
    opciones: { crearBodegas?: boolean } = {},
  ) {
    this.crearBodegas = opciones.crearBodegas ?? false;
    this.bodegas = new EmparejadorBodegas(bodegas, supresiones.bodegas ?? []);
    for (const b of bodegas) this.paisBodega.set(b.id, (b.pais ?? "ES").toUpperCase());
    this.vinos = new EmparejadorVinos(vinos, [], supresiones.vinos ?? []);
    for (const v of vinos) {
      this.bodegaDe.set(v.id, v.bodegaId);
      this.tipoDe.set(v.id, v.tipo);
      this.indexarCanon(v);
    }
  }

  get totalBodegas(): number {
    return this.bodegas.total;
  }

  bodegaDelVino(vinoId: string): string | null {
    return this.bodegaDe.get(vinoId) ?? null;
  }

  tipoDelVino(vinoId: string): TipoVino {
    return this.tipoDe.get(vinoId) ?? null;
  }

  /** Permite (o no) que los premios destacados den de alta bodegas. */
  permitirCrearBodegas(si: boolean) {
    this.crearBodegas = si;
  }

  /** Recuerda una bodega recién creada: los premios siguientes del mismo productor la encuentran. */
  anadirBodega(b: BodegaCatalogo) {
    this.bodegas.anadir(b);
    this.paisBodega.set(b.id, (b.pais ?? "ES").toUpperCase());
  }

  /** Recuerda un vino recién creado: los premios siguientes del mismo vino lo encuentran. */
  anadirVino(v: VinoPremiable) {
    this.vinos.anadir(v);
    this.bodegaDe.set(v.id, v.bodegaId);
    this.tipoDe.set(v.id, v.tipo);
    this.indexarCanon(v);
  }

  /** Índice por nombre canónico, también por los nombres anteriores del vino (alias). */
  private indexarCanon(v: VinoPremiable) {
    const claves = new Set(nombresDe(v).map((n) => claveVino(n, v.tipo)).filter(Boolean));
    for (const k of claves) this.porCanon.set(k, [...(this.porCanon.get(k) ?? []), v]);
  }

  emparejar(p: PremioLeido): ResultadoPremio {
    const pais = paisDe(p);
    const eb = p.productor
      ? this.bodegas.emparejar({ nombre: p.productor, pais })
      : { estado: "nueva" as const, bodegaId: null, confianza: 0, candidatos: [] };
    const base = { candidatos: eb.candidatos, vinos: [] as ResultadoPremio["vinos"] };
    // Bodegas en las que buscar el vino: la vinculada o las candidatas razonables (un nombre de
    // vino idéntico dentro de una candidata confirma la bodega: razón social ≠ marca).
    const bodegas =
      eb.estado === "vinculada"
        ? [eb.bodegaId!]
        : eb.candidatos.filter((c) => !c.supresionId && c.puntuacion >= UMBRAL_REVISION).map((c) => c.id);
    const clara = bodegaClara(eb);
    const parecidos: ResultadoPremio["vinos"] = [];
    let sinVino = false;
    for (const bodegaId of bodegas) {
      const r = this.vinos.emparejar({ bodegaId, nombre: p.nombre, tipo: p.tipo, crianza: null, ean: null });
      if (r.estado === "nuevo" && bodegaId === clara) sinVino = true;
      if (r.estado === "vinculado") {
        const conf = eb.estado === "vinculada" ? 1 : r3(0.5 + 0.5 * (eb.candidatos.find((c) => c.id === bodegaId)?.puntuacion ?? 0));
        return { ...base, estado: "emparejado", vinoId: r.vinoId, bodegaId, confianza: conf, motivo: `vino_${r.motivo}` };
      }
      if (r.estado === "revision" && r.motivo === "parecido") parecidos.push(...r.candidatos);
    }

    // Sin bodega reconocible: un nombre de vino único en todo el catálogo, de la misma D.O. y sin
    // un tipo en el nombre que el premio no diga («Salvueros» rosado ≠ «Salvueros Tinto»).
    const canon = claveVino(p.nombre, p.tipo);
    const iguales = canon.length >= 5 ? (this.porCanon.get(canon) ?? []) : [];
    const tiposDe = (n: string) => new Set(claveTexto(n).split(" ").filter((w) => PALABRAS_TIPO.has(w)));
    const tiposPremio = tiposDe(p.nombre);
    if (
      iguales.length === 1 &&
      (this.paisBodega.get(iguales[0]!.bodegaId) ?? "ES") === pais &&
      mismaDenominacion(iguales[0]!.denominacion, p.denominacion) &&
      (p.tipo === null || iguales[0]!.tipo === null || iguales[0]!.tipo === p.tipo) &&
      [...tiposDe(iguales[0]!.nombre)].every((w) => tiposPremio.has(w))
    ) {
      const v = iguales[0]!;
      return { ...base, estado: "emparejado", vinoId: v.id, bodegaId: v.bodegaId, confianza: 0.85, motivo: "vino_unico_do" };
    }

    const creable = !!p.tipo && claveVino(p.nombre, p.tipo).length >= 3 && !SIN_ALCOHOL.test(p.nombre) &&
      (pais === "ES" || premioDestacado(p));

    // Bodega inequívoca, ningún vino suyo parecido y tipo conocido: el premio da de alta el vino.
    if (sinVino && parecidos.length === 0 && creable && p.tipo) {
      return {
        ...base, estado: "crear", vinoId: null, bodegaId: clara, confianza: eb.confianza, motivo: "vino_creado",
        nuevo: { nombre: nombreVinoNuevo(p.nombre), tipo: p.tipo, crianza: crianzaDe(p.nombre) },
      };
    }

    // Ninguna bodega parecida y premio destacado: se dan de alta la bodega y el vino.
    const productor = p.productor ? nombreBodegaNueva(p.productor) : "";
    if (
      this.crearBodegas && creable && p.tipo && premioDestacado(p) && claveTexto(productor).length >= 3 &&
      eb.candidatos.every((c) => c.puntuacion < UMBRAL_REVISION)
    ) {
      return {
        ...base, estado: "crear", vinoId: null, bodegaId: null, confianza: 0, motivo: "bodega_creada",
        nuevo: { nombre: nombreVinoNuevo(p.nombre), tipo: p.tipo, crianza: crianzaDe(p.nombre) },
        nuevaBodega: { nombre: productor, pais, region: p.region ? limpiarEspacios(p.region) : null },
      };
    }

    if (parecidos.length > 0 && (eb.estado === "vinculada" || eb.estado === "revision")) {
      return {
        ...base, vinos: parecidos.slice(0, 3), estado: "revision", vinoId: null, bodegaId: null,
        confianza: eb.confianza, motivo: "vino parecido en la bodega",
      };
    }
    return {
      ...base, estado: "pendiente", vinoId: null, bodegaId: null, confianza: eb.confianza,
      motivo: clara ? (p.tipo ? "vino fuera del catálogo" : "vino fuera del catálogo, sin tipo") : "bodega fuera del catálogo",
    };
  }
}

/**
 * Bodega en la que un premio puede crear su vino: la vinculada o, como el certamen solo da la razón
 * social (sin municipio, tope 0,85), la primera candidata por nombre igual (no «contenido»: Pazo
 * San Mauro ≠ Bodegas Mauro), sin supresión y con ventaja clara sobre la segunda.
 */
function bodegaClara(eb: { estado: string; bodegaId: string | null; candidatos: CandidatoBodega[] }): string | null {
  if (eb.estado === "vinculada") return eb.bodegaId;
  const [a, b] = eb.candidatos;
  if (!a || a.supresionId || a.motivo !== "nombre" || a.puntuacion < 0.85) return null;
  return !b || a.puntuacion - b.puntuacion >= MARGEN_BODEGA ? a.id : null;
}

/** Nombre con el que se crea el vino: el del certamen, sin mayúsculas sostenidas. */
export function nombreVinoNuevo(nombre: string): string {
  return capitalizarSiMayusculas(limpiarEspacios(nombre));
}

// ---------------------------------------------------------------------------------------------
// Guardado
// ---------------------------------------------------------------------------------------------

interface RegistroPrevio extends EstadoAdminRegistro {
  id: string;
  id_externo: string;
  entidad_tipo: string | null;
  entidad_id: string | null;
}

interface PremioPrevio {
  id: string;
  id_externo: string;
  vino_id: string;
  anio: number | null;
  edicion: number | null;
  medalla: string | null;
  puntos: number | null;
  distincion: string | null;
  mencion: string | null;
  url: string | null;
}

export interface ContadoresPremios {
  emparejados: number;
  pendientes: number;
  /** Vinos dados de alta por premios (incluidos en `emparejados`). */
  vinosCreados: number;
  /** Bodegas dadas de alta por premios destacados. */
  bodegasCreadas: number;
}

type Resolucion = ResultadoPremio | { estado: "descartado"; motivo: string };

/** Lee el catálogo, empareja y guarda los premios de un certamen. */
export class GuardadoPremios {
  private certamenId = "";
  private registros = new Map<string, RegistroPrevio>();
  private premios = new Map<string, PremioPrevio>();
  private vinosVivos = new Set<string>();
  private emp: EmparejadorPremios | null = null;
  private slugsVino = new Set<string>();
  private slugBodega = new Map<string, string>();
  private denominaciones = new Map<string, string | null>();
  /** Vinos creados en esta ejecución, por bodega y nombre canónico. */
  private creados = new Map<string, string>();
  /** Bodegas creadas en esta ejecución, por país y nombre (varios premios del mismo productor en un lote). */
  private bodegasCreadas = new Map<string, string>();
  private slugsBodega = new Set<string>();
  readonly resumen: ContadoresPremios = { emparejados: 0, pendientes: 0, vinosCreados: 0, bodegasCreadas: 0 };

  private db: ClienteDb;
  private fuenteId: string;
  private log: Log;
  private contadores: Contadores;

  constructor(db: ClienteDb, fuenteId: string, log: Log, contadores: Contadores) {
    this.db = db;
    this.fuenteId = fuenteId;
    this.log = log;
    this.contadores = contadores;
  }

  /** Carga certamen, premios y registros previos y el catálogo; devuelve el emparejador. */
  async preparar(slugCertamen: string, cargar: (db: ClienteDb) => Promise<EmparejadorPremios>): Promise<EmparejadorPremios> {
    const c = sinError(await this.db.from("certamenes").select("id").eq("slug", slugCertamen).maybeSingle(), "leer certamen");
    if (!c) throw new Error(`No existe el certamen '${slugCertamen}' (¿falta la migración?)`);
    this.certamenId = c.id;
    for (let d = 0; ; d += 1000) {
      const filas = sinError(
        await this.db.from("registros_fuente")
          .select("id, id_externo, entidad_tipo, entidad_id, supresion_id, decision, decision_tipo, decision_id")
          .eq("fuente_id", this.fuenteId).order("id").range(d, d + 999),
        "leer registros",
      );
      for (const f of filas) this.registros.set(f.id_externo, f);
      if (filas.length < 1000) break;
    }
    for (let d = 0; ; d += 1000) {
      const filas = sinError(
        await this.db.from("premios")
          .select("id, id_externo, vino_id, anio, edicion, medalla, puntos, distincion, mencion, url")
          .eq("certamen_id", this.certamenId).order("id").range(d, d + 999),
        "leer premios",
      );
      for (const f of filas) this.premios.set(f.id_externo, { ...f, puntos: f.puntos == null ? null : Number(f.puntos) });
      if (filas.length < 1000) break;
    }
    const emp = await cargar(this.db);
    this.emp = emp;
    // D.O. por clave comparable (para el vino creado); una clave ambigua no asigna D.O.
    for (const d of sinError(await this.db.from("denominaciones").select("id, nombre"), "leer denominaciones")) {
      const k = claveDenominacion(d.nombre);
      if (k) this.denominaciones.set(k, this.denominaciones.has(k) ? null : d.id);
    }
    this.log.info(`Certamen ${slugCertamen}: ${this.premios.size} premios y ${this.registros.size} registros previos; ${emp.totalBodegas} bodegas candidatas`);
    return emp;
  }

  /** Recuerda qué vinos existen (para no reutilizar un vínculo a un vino borrado). */
  conocerVinos(ids: Iterable<string>) {
    for (const id of ids) this.vinosVivos.add(id);
  }

  /**
   * Resultado de un premio teniendo en cuenta lo ya decidido: la decisión del admin manda y un
   * vínculo de una ejecución anterior se mantiene (estable aunque cambie el emparejador).
   */
  resolver(p: PremioLeido, emp: EmparejadorPremios): ResultadoPremio | { estado: "descartado"; motivo: string } {
    const previo = this.registros.get(p.idExterno);
    const decision = decisionAdmin(previo);
    if (decision?.tipo === "suprimido" || decision?.tipo === "descartar") return { estado: "descartado", motivo: "decisión del admin" };
    const fijo = (vinoId: string, motivo: string): ResultadoPremio => ({
      estado: "emparejado", vinoId, bodegaId: emp.bodegaDelVino(vinoId), confianza: 1, motivo, candidatos: [], vinos: [],
    });
    if (decision?.tipo === "asociar" && decision.entidad === "vino" && this.vinosVivos.has(decision.id)) return fijo(decision.id, "admin");
    if (previo?.entidad_tipo === "vino" && previo.entidad_id && this.vinosVivos.has(previo.entidad_id)) {
      return fijo(previo.entidad_id, "vinculado antes");
    }
    return emp.emparejar(p);
  }

  /** Da de alta la bodega de un premio destacado (una vez por país y nombre). */
  private async crearBodega(b: BodegaNueva): Promise<string> {
    const clave = `${b.pais}|${claveTexto(b.nombre)}`;
    const previa = this.bodegasCreadas.get(clave);
    if (previa) return previa;
    const base = slugify(b.nombre) || "bodega";
    const pais = b.pais.toLowerCase();
    const candidatos = [base, `${base}-${pais}`, ...Array.from({ length: 49 }, (_, i) => `${base}-${pais}-${i + 2}`)];
    const { id, slug } = await insertarConSlug(
      this.db,
      "bodegas",
      { nombre: b.nombre, pais: b.pais, region: b.region, fuente_id: this.fuenteId },
      candidatos,
      this.slugsBodega,
    );
    this.bodegasCreadas.set(clave, id);
    this.slugBodega.set(id, slug);
    this.emp?.anadirBodega({ id, nombre: b.nombre, pais: b.pais });
    this.resumen.bodegasCreadas++;
    this.log.info(`Bodega creada por premio: «${b.nombre}» (${b.pais}${b.region ? `, ${b.region}` : ""})`);
    return id;
  }

  /** Da de alta el vino de un premio «crear» (una vez por bodega y nombre) y lo devuelve emparejado. */
  private async crearVino(p: PremioLeido, r: ResultadoPremio): Promise<ResultadoPremio> {
    const n = r.nuevo!;
    const bodegaId = r.bodegaId ?? (await this.crearBodega(r.nuevaBodega!));
    const clave = `${bodegaId}|${claveVino(n.nombre, n.tipo)}`;
    let vinoId = this.creados.get(clave);
    if (!vinoId) {
      let slugB = this.slugBodega.get(bodegaId);
      if (!slugB) {
        slugB = sinError(await this.db.from("bodegas").select("slug").eq("id", bodegaId).single(), "leer bodega").slug;
        this.slugBodega.set(bodegaId, slugB);
      }
      const base = slugify(n.nombre) || "vino";
      const candidatos = [base, `${slugB}-${base}`, ...Array.from({ length: 49 }, (_, i) => `${slugB}-${base}-${i + 2}`)];
      // Las D.O. del catálogo son españolas: un vino de fuera no se cuelga de una homónima («La Rioja», Argentina).
      const denominacionId = paisDe(p) === "ES" ? (this.denominaciones.get(claveDenominacion(p.denominacion)) ?? null) : null;
      ({ id: vinoId } = await insertarConSlug(
        this.db,
        "vinos",
        { bodega_id: bodegaId, nombre: n.nombre, tipo: n.tipo, crianza: n.crianza, denominacion_id: denominacionId, fuente_id: this.fuenteId },
        candidatos,
        this.slugsVino,
      ));
      this.creados.set(clave, vinoId);
      this.vinosVivos.add(vinoId);
      this.emp?.anadirVino({ id: vinoId, bodegaId, nombre: n.nombre, tipo: n.tipo, crianza: n.crianza, denominacion: p.denominacion });
      this.resumen.vinosCreados++;
      this.log.info(`Vino creado por premio: «${n.nombre}» (${n.tipo}) en la bodega ${slugB}`);
    }
    return { ...r, estado: "emparejado", vinoId, bodegaId };
  }

  /** Guarda un lote (una página del listado): registros y, si hay vino, el premio. */
  async guardarLote(entrada: { p: PremioLeido; r: Resolucion }[]) {
    if (entrada.length === 0) return;
    const lote: { p: PremioLeido; r: Resolucion }[] = [];
    for (const { p, r } of entrada) lote.push({ p, r: r.estado === "crear" ? await this.crearVino(p, r) : r });
    const ahora = new Date().toISOString();
    const registros = sinError(
      await this.db.from("registros_fuente").upsert(
        lote.map(({ p, r }) => {
          const vinoId = r.estado === "emparejado" ? r.vinoId : null;
          return {
            fuente_id: this.fuenteId,
            id_externo: p.idExterno,
            url: p.url,
            datos: JSON.parse(JSON.stringify({
              ...p.crudo,
              nombre: p.nombre,
              anio: p.anio,
              edicion: p.edicion,
              emparejamiento: "candidatos" in r
                ? { estado: r.estado, motivo: r.motivo, confianza: r.confianza, candidatos: r.candidatos, vinos: r.vinos, nuevo: r.nuevo }
                : { estado: r.estado, motivo: r.motivo },
            })),
            entidad_tipo: vinoId ? ("vino" as const) : null,
            entidad_id: vinoId,
            confianza_emparejamiento: "confianza" in r ? Math.min(1, Math.max(0, r.confianza)) : null,
            estado_emparejamiento:
              r.estado === "emparejado" ? ("emparejado" as const)
              : r.estado === "revision" ? ("revision" as const)
              : r.estado === "descartado" ? ("descartado" as const)
              : ("pendiente" as const),
            visto_por_ultima_vez: ahora,
          };
        }),
        { onConflict: "fuente_id,id_externo" },
      ).select("id, id_externo"),
      "guardar registros",
    );
    const registroDe = new Map(registros.map((x) => [x.id_externo, x.id]));

    const filas = [];
    const borrar: string[] = [];
    for (const { p, r } of lote) {
      const previo = this.premios.get(p.idExterno);
      if (r.estado !== "emparejado") {
        if (r.estado === "descartado") {
          this.contadores.descartados++;
          if (previo) borrar.push(previo.id);
        } else if (r.estado === "revision") this.contadores.revision++;
        else this.resumen.pendientes++;
        continue;
      }
      this.resumen.emparejados++;
      const fila = {
        certamen_id: this.certamenId,
        vino_id: r.vinoId!,
        anio: p.anio,
        edicion: p.edicion,
        medalla: p.medalla,
        puntos: p.puntos,
        distincion: p.distincion,
        mencion: p.mencion,
        url: p.url,
        id_externo: p.idExterno,
        fuente_id: this.fuenteId,
        registro_id: registroDe.get(p.idExterno) ?? null,
        visto_por_ultima_vez: ahora,
      };
      if (!previo) this.contadores.nuevos++;
      else if (
        previo.vino_id !== fila.vino_id || previo.anio !== fila.anio || previo.edicion !== fila.edicion ||
        previo.medalla !== fila.medalla || previo.puntos !== fila.puntos || previo.distincion !== fila.distincion ||
        previo.mencion !== fila.mencion || previo.url !== fila.url
      ) this.contadores.actualizados++;
      else this.contadores.sinCambios++;
      filas.push(fila);
    }
    // oculto_admin no va en el upsert: lo decide el admin y se conserva.
    if (filas.length) sinError(await this.db.from("premios").upsert(filas, { onConflict: "certamen_id,id_externo" }), "guardar premios");
    if (borrar.length) sinError(await this.db.from("premios").delete().in("id", borrar), "borrar premios descartados");
  }
}
