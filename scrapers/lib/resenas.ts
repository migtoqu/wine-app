// Reseñas externas (migración 20261207155544_resenas_externas): emparejamiento de un vino reseñado
// en otra web con el catálogo y guardado idempotente en `resenas_externas`.
//
// Los medios nombran el vino con el productor delante y sin separarlo («Torres Mas La Plana»), así
// que se prueban los cortes posibles productor | vino con el emparejador de premios y se queda el
// que da un vino del catálogo. Una reseña nunca crea bodegas. Crea el vino solo con la misma regla que
// los premios y si el medio da la bodega aparte (Spanish Wine Lover): bodega inequívoca, ningún vino
// suyo parecido, tipo conocido y un nombre que no sea solo genérico («Crianza»). Si no, queda sin vino
// ('pendiente') y se reintenta en la siguiente ejecución.
import { claveVino } from "../emparejamiento/vinos.ts";
import { insertarConSlug } from "./consolidacion/slug.ts";
import { sinError, type ClienteDb } from "./db.ts";
import type { Contadores } from "./ejecucion.ts";
import type { Log } from "./log.ts";
import { claveDenominacion, tipoDeNombre, type EmparejadorPremios, type PremioLeido, type VinoNuevo } from "./premios.ts";
import { claveTexto, limpiarEspacios, slugify } from "./texto.ts";

/** Una reseña tal como la da el medio, ya normalizada. */
export interface ResenaExterna {
  idExterno: string;
  /** El vino tal como lo nombra el medio. */
  leido: string;
  /** Productor y vino juntos, sin añada. */
  nombre: string;
  anio: number | null;
  /** D.O. o región que da el medio (ayuda a reconocer un nombre de vino único). */
  region: string | null;
  puntos: number | null;
  escala: number | null;
  url: string;
  titulo: string | null;
  /** AAAA-MM-DD. */
  fecha: string | null;
  autor: string | null;
  medio: string;
  /** Bodega, si el medio la da aparte del vino (Spanish Wine Lover); si no, se deduce del nombre. */
  productor?: string | null;
  /** Tipo o categoría que da el medio («Blanco», «Amontillado»), si lo da aparte del nombre. */
  categoria?: string | null;
}

export interface EmparejamientoResena {
  vinoId: string | null;
  confianza: number;
  motivo: string;
  /** Corte elegido: productor | vino. */
  productor: string | null;
  /** Vino que hay que dar de alta (bodega inequívoca sin ese vino); `vinoId` queda null hasta crearlo. */
  crear?: VinoNuevo & { bodegaId: string; denominacion: string | null };
}

/** Nombres del catálogo con los que comprobar que una reseña es de verdad de ese vino. */
export interface NombresCatalogo {
  /** Nombre y nombres anteriores (alias) de cada vino. */
  vino: Map<string, string[]>;
  /** Nombre, marcas y nombres alternativos (razón social…) de cada bodega. */
  bodega: Map<string, string[]>;
}

// Palabras que el medio añade sin que nombren otro vino: tipo de bodega, crianza, «parcela», «finca»…
const RELLENO = new Set([
  "bodega", "bodegas", "celler", "cellers", "cava", "cavas", "vinos", "parcela", "paraje", "finca", "roble",
  "crianza", "reserva", "gran", "vino", "tierra", "doca", "the", "and", "del", "las", "los",
]);

const palabras = (s: string) => claveTexto(s).split(" ").filter((p) => p.length >= 3);

/**
 * ¿Cada palabra de la reseña sale en el nombre del vino, en el de su bodega o en la región, o es
 * relleno? Evita dar por bueno un vino por la cola del nombre: «Can Sumoi Xarel.lo» no es el
 * «Mont-Rubí Xarel·lo», ni «Lustau Anniversario 125 Añada» el «Añada» de Lustau.
 */
export function palabrasExplicadas(nombre: string, region: string | null, vino: string[], bodega: string[]): boolean {
  const conocidas = new Set([...vino, ...bodega, region ?? ""].flatMap(palabras));
  return palabras(nombre).every((p) => conocidas.has(p) || RELLENO.has(p));
}

// Palabras de tipo, crianza o mención que no nombran un vino por sí solas («Crianza», «Fino», «Brut
// Nature»): un nombre hecho solo de ellas no da de alta un vino.
const GENERICAS = new Set([
  ...RELLENO, "tinto", "blanco", "rosado", "rose", "clarete", "joven", "barrica", "fermentado", "brut", "nature",
  "extra", "seco", "semiseco", "semidulce", "dulce", "espumoso", "fino", "manzanilla", "oloroso", "amontillado",
  "palo", "cortado", "pedro", "ximenez", "moscatel", "cream", "vendimia", "seleccion", "edicion", "limitada",
  "especial", "cosecha", "anada", "sobre", "lias", "vinas", "viejas", "old", "vines", "rama",
]);

/** ¿El nombre tiene alguna palabra propia (no genérica) con la que dar de alta un vino? */
export function nombrePropio(nombre: string): boolean {
  return palabras(nombre).some((p) => !GENERICAS.has(p) && !/^\d+$/.test(p));
}

// Palabras vacías para comparar nombres; aquí sí cuentan las cortas y los números («XR», «PV», «4 Meses»).
const VACIAS = new Set(["de", "la", "el", "en", "y", "i", "a", "o", "e", "d", "l", "n", "no", "&"]);
const propiasDe = (s: string) => claveTexto(s).split(" ").filter((p) => p && !VACIAS.has(p) && !GENERICAS.has(p));

/**
 * ¿La bodega ya tiene un vino del mismo tipo cuyo nombre contiene todas las palabras propias del
 * nuevo? Entonces el medio lo ha abreviado («Remírez de Ganuza» por «Remírez de Ganuza Blanco»,
 * «Finca Valiñas» por «Finca Valiñas Albariño») o solo cambia una palabra genérica, y no se sabe
 * cuál es: no se crea (queda pendiente).
 */
export function abreviaOtroVino(
  nombre: string,
  tipo: string | null,
  bodegaId: string,
  emp: Pick<EmparejadorPremios, "bodegaDelVino" | "tipoDelVino">,
  nombres: NombresCatalogo,
): boolean {
  const propias = new Set(propiasDe(nombre));
  if (!propias.size) return true;
  for (const [vinoId, ns] of nombres.vino) {
    if (emp.bodegaDelVino(vinoId) !== bodegaId) continue;
    const t = emp.tipoDelVino(vinoId);
    if (tipo && t && t !== tipo) continue;
    for (const n of ns) {
      const otras = new Set(propiasDe(n));
      if ([...propias].every((p) => otras.has(p))) return true;
    }
  }
  return false;
}

/** Palabras que como mucho puede tener el productor delante del vino. */
const MAX_PRODUCTOR = 4;

/**
 * Busca el vino de la reseña probando como productor las primeras 1–4 palabras del nombre (y como
 * vino el resto o el nombre entero). Gana el vino con más confianza; un empate entre vinos
 * distintos no se resuelve (pendiente).
 */
export function emparejarResena(
  emp: EmparejadorPremios,
  nombres: NombresCatalogo,
  r: Pick<ResenaExterna, "nombre" | "anio" | "region" | "idExterno" | "url" | "productor" | "categoria">,
): EmparejamientoResena {
  const palabras = limpiarEspacios(r.nombre).split(" ");
  const intentos: { productor: string | null; nombre: string }[] = [];
  // Con la bodega aparte, el nombre es solo el del vino: se prueba primero así.
  if (r.productor) intentos.push({ productor: r.productor, nombre: r.nombre });
  for (let k = 1; k <= Math.min(MAX_PRODUCTOR, palabras.length - 1); k++) {
    const productor = palabras.slice(0, k).join(" ");
    intentos.push({ productor, nombre: palabras.slice(k).join(" ") });
    intentos.push({ productor, nombre: r.nombre });
  }
  intentos.push({ productor: null, nombre: r.nombre });

  const aciertos = new Map<string, { confianza: number; motivo: string; productor: string | null }>();
  let motivoFallo = "bodega fuera del catálogo";
  let crear: EmparejamientoResena["crear"];
  for (const [n, i] of intentos.entries()) {
    const p: PremioLeido = {
      idExterno: r.idExterno, url: r.url, nombre: i.nombre, anio: r.anio, edicion: r.anio ?? 2000,
      medalla: null, puntos: null, distincion: "reseña", mencion: null, productor: i.productor,
      denominacion: r.region, tipo: tipoDeNombre(i.nombre, r.categoria ?? null), pais: "ES", crudo: {},
    };
    const res = emp.emparejar(p);
    // Solo el primer intento (bodega dada por el medio y nombre entero) puede dar de alta el vino.
    if (n === 0 && r.productor && res.estado === "crear" && res.bodegaId && res.nuevo && nombrePropio(r.nombre) &&
      !abreviaOtroVino(r.nombre, res.nuevo.tipo, res.bodegaId, emp, nombres)) {
      crear = { ...res.nuevo, bodegaId: res.bodegaId, denominacion: r.region };
    }
    if (res.estado === "emparejado" && res.vinoId) {
      // Si el medio da el tipo aparte, un vino de otro color con el mismo nombre no vale
      // (Castillo Ygay blanco ≠ Castillo Ygay tinto).
      const tipoMedio = r.categoria ? tipoDeNombre("", r.categoria) : null;
      const tipoVino = emp.tipoDelVino(res.vinoId);
      if (tipoMedio && tipoVino && tipoMedio !== tipoVino) {
        motivoFallo = "vino de otro tipo";
        continue;
      }
      const bodegaId = res.bodegaId ?? emp.bodegaDelVino(res.vinoId);
      const ok = palabrasExplicadas(r.nombre, r.region, nombres.vino.get(res.vinoId) ?? [], (bodegaId && nombres.bodega.get(bodegaId)) || []);
      if (!ok) {
        motivoFallo = "nombre con palabras que no son de ese vino";
        continue;
      }
      const previo = aciertos.get(res.vinoId);
      if (!previo || res.confianza > previo.confianza) {
        aciertos.set(res.vinoId, { confianza: res.confianza, motivo: res.motivo, productor: i.productor });
      }
    } else if (res.estado !== "pendiente" || res.motivo !== "bodega fuera del catálogo") {
      // Hubo bodega: el fallo es del vino («vino fuera del catálogo», «vino parecido en la bodega»).
      motivoFallo = res.estado === "crear" ? "vino fuera del catálogo" : res.motivo;
    }
  }
  const orden = [...aciertos.entries()].sort((a, b) => b[1].confianza - a[1].confianza);
  const [primero, segundo] = orden;
  if (!primero) {
    if (crear) return { vinoId: null, confianza: 1, motivo: "vino_creado", productor: r.productor ?? null, crear };
    return { vinoId: null, confianza: 0, motivo: motivoFallo, productor: null };
  }
  if (segundo && segundo[1].confianza === primero[1].confianza) {
    return { vinoId: null, confianza: primero[1].confianza, motivo: "ambigua: varios vinos posibles", productor: null };
  }
  return { vinoId: primero[0], confianza: primero[1].confianza, motivo: primero[1].motivo, productor: primero[1].productor };
}

export interface ResenaPrevia {
  id: string;
  id_externo: string;
  vino_id: string | null;
  productor: string | null;
  autor: string | null;
  fecha: string | null;
}

/** Guarda las reseñas de una fuente: alta de las nuevas, vínculo de las pendientes que ya se reconocen. */
export class GuardadoResenas {
  private previas = new Map<string, ResenaPrevia>();
  readonly resumen = { leidas: 0, conVino: 0, pendientes: 0, nuevas: 0, vinosCreados: 0 };
  private emp: EmparejadorPremios | null = null;
  private denominaciones = new Map<string, string | null>();
  private slugsVino = new Set<string>();
  private slugBodega = new Map<string, string>();
  /** Vinos creados en esta ejecución, por bodega y nombre canónico. */
  private creados = new Map<string, string>();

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

  async preparar() {
    for (let d = 0; ; d += 1000) {
      const filas = sinError(
        await this.db.from("resenas_externas").select("id, id_externo, vino_id, productor, autor, fecha")
          .eq("fuente_id", this.fuenteId).order("id").range(d, d + 999),
        "leer reseñas",
      );
      for (const f of filas) this.previas.set(f.id_externo, f);
      if (filas.length < 1000) break;
    }
    this.log.info(`${this.previas.size} reseñas previas de la fuente`);
  }

  /**
   * Permite dar de alta los vinos que propone `emparejarResena` (`crear`). El emparejador recibe los
   * vinos creados para que otra reseña del mismo vino en la misma ejecución lo encuentre.
   */
  async permitirCrearVinos(emp: EmparejadorPremios) {
    this.emp = emp;
    // D.O. por clave comparable; una clave ambigua no asigna D.O.
    for (const d of sinError(await this.db.from("denominaciones").select("id, nombre"), "leer denominaciones")) {
      const k = claveDenominacion(d.nombre);
      if (k) this.denominaciones.set(k, this.denominaciones.has(k) ? null : d.id);
    }
  }

  private async crearVino(c: NonNullable<EmparejamientoResena["crear"]>): Promise<string> {
    const clave = `${c.bodegaId}|${claveVino(c.nombre, c.tipo)}`;
    const previo = this.creados.get(clave);
    if (previo) return previo;
    let slugB = this.slugBodega.get(c.bodegaId);
    if (!slugB) {
      slugB = sinError(await this.db.from("bodegas").select("slug").eq("id", c.bodegaId).single(), "leer bodega").slug;
      this.slugBodega.set(c.bodegaId, slugB);
    }
    const base = slugify(c.nombre) || "vino";
    const candidatos = [base, `${slugB}-${base}`, ...Array.from({ length: 49 }, (_, i) => `${slugB}-${base}-${i + 2}`)];
    const { id } = await insertarConSlug(
      this.db,
      "vinos",
      {
        bodega_id: c.bodegaId, nombre: c.nombre, tipo: c.tipo, crianza: c.crianza,
        denominacion_id: this.denominaciones.get(claveDenominacion(c.denominacion)) ?? null, fuente_id: this.fuenteId,
      },
      candidatos,
      this.slugsVino,
    );
    this.creados.set(clave, id);
    this.emp?.anadirVino({ id, bodegaId: c.bodegaId, nombre: c.nombre, tipo: c.tipo, crianza: c.crianza, denominacion: c.denominacion });
    this.resumen.vinosCreados++;
    this.log.info(`Vino creado por reseña: «${c.nombre}» (${c.tipo}) en la bodega ${slugB}`);
    return id;
  }

  /** Reseña ya guardada con ese id (para no volver a pedir lo que ya se sabe). */
  previa(idExterno: string): ResenaPrevia | undefined {
    return this.previas.get(idExterno);
  }

  async guardar(lote: { r: ResenaExterna; e: EmparejamientoResena }[]) {
    if (lote.length === 0) return;
    for (const item of lote) {
      if (item.e.crear && !item.e.vinoId && this.emp) item.e = { ...item.e, vinoId: await this.crearVino(item.e.crear) };
    }
    const ahora = new Date().toISOString();
    const filas = lote.map(({ r, e }) => {
      const previa = this.previas.get(r.idExterno);
      // El vínculo se recalcula en cada ejecución (el catálogo cambia y el emparejamiento mejora);
      // lo que el admin decide (ocultar) va en `oculto_admin`, que aquí no se toca.
      const vinoId = e.vinoId;
      this.resumen.leidas++;
      if (vinoId) this.resumen.conVino++;
      else this.resumen.pendientes++;
      if (!previa) {
        this.resumen.nuevas++;
        this.contadores.nuevos++;
      } else if (previa.vino_id !== vinoId) this.contadores.actualizados++;
      else this.contadores.sinCambios++;
      return {
        fuente_id: this.fuenteId,
        id_externo: r.idExterno,
        vino_id: vinoId,
        medio: r.medio,
        autor: r.autor,
        titulo: r.titulo,
        nombre_leido: r.leido,
        productor: r.productor ?? null,
        anio: r.anio,
        puntos: r.puntos,
        escala_max: r.escala,
        url: r.url,
        fecha: r.fecha,
        motivo: e.motivo,
        confianza: e.vinoId ? e.confianza : null,
        visto_por_ultima_vez: ahora,
      };
    });
    const guardadas = sinError(
      await this.db.from("resenas_externas").upsert(filas, { onConflict: "fuente_id,id_externo" }).select("id, id_externo, vino_id, productor, autor, fecha"),
      "guardar reseñas",
    );
    for (const f of guardadas) this.previas.set(f.id_externo, f);
  }
}
