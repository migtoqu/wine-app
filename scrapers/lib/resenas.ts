// Reseñas externas (migración 20261207155544_resenas_externas): emparejamiento de un vino reseñado
// en otra web con el catálogo y guardado idempotente en `resenas_externas`.
//
// Los medios nombran el vino con el productor delante y sin separarlo («Torres Mas La Plana»), así
// que se prueban los cortes posibles productor | vino con el emparejador de premios y se queda el
// que da un vino del catálogo. Una reseña nunca crea bodegas ni vinos: si no se reconoce queda sin
// vino ('pendiente') y se reintenta en la siguiente ejecución.
import { sinError, type ClienteDb } from "./db.ts";
import type { Contadores } from "./ejecucion.ts";
import type { Log } from "./log.ts";
import { tipoDeNombre, type EmparejadorPremios, type PremioLeido } from "./premios.ts";
import { claveTexto, limpiarEspacios } from "./texto.ts";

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
  for (const i of intentos) {
    const p: PremioLeido = {
      idExterno: r.idExterno, url: r.url, nombre: i.nombre, anio: r.anio, edicion: r.anio ?? 2000,
      medalla: null, puntos: null, distincion: "reseña", mencion: null, productor: i.productor,
      denominacion: r.region, tipo: tipoDeNombre(i.nombre, r.categoria ?? null), pais: "ES", crudo: {},
    };
    const res = emp.emparejar(p);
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
  if (!primero) return { vinoId: null, confianza: 0, motivo: motivoFallo, productor: null };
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
  readonly resumen = { leidas: 0, conVino: 0, pendientes: 0, nuevas: 0 };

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

  /** Reseña ya guardada con ese id (para no volver a pedir lo que ya se sabe). */
  previa(idExterno: string): ResenaPrevia | undefined {
    return this.previas.get(idExterno);
  }

  async guardar(lote: { r: ResenaExterna; e: EmparejamientoResena }[]) {
    if (lote.length === 0) return;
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
