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
import { limpiarEspacios } from "./texto.ts";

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
}

export interface EmparejamientoResena {
  vinoId: string | null;
  confianza: number;
  motivo: string;
  /** Corte elegido: productor | vino. */
  productor: string | null;
}

/** Palabras que como mucho puede tener el productor delante del vino. */
const MAX_PRODUCTOR = 4;

/**
 * Busca el vino de la reseña probando como productor las primeras 1–4 palabras del nombre (y como
 * vino el resto o el nombre entero). Gana el vino con más confianza; un empate entre vinos
 * distintos no se resuelve (pendiente).
 */
export function emparejarResena(emp: EmparejadorPremios, r: Pick<ResenaExterna, "nombre" | "anio" | "region" | "idExterno" | "url">): EmparejamientoResena {
  const palabras = limpiarEspacios(r.nombre).split(" ");
  const intentos: { productor: string | null; nombre: string }[] = [];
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
      denominacion: r.region, tipo: tipoDeNombre(i.nombre), pais: "ES", crudo: {},
    };
    const res = emp.emparejar(p);
    if (res.estado === "emparejado" && res.vinoId) {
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

interface ResenaPrevia {
  id: string;
  id_externo: string;
  vino_id: string | null;
}

/** Guarda las reseñas de una fuente: alta de las nuevas, vínculo de las pendientes que ya se reconocen. */
export class GuardadoResenas {
  private previas = new Map<string, ResenaPrevia>();
  private vinosVivos = new Set<string>();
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

  async preparar(vinos: Iterable<string>) {
    for (const v of vinos) this.vinosVivos.add(v);
    for (let d = 0; ; d += 1000) {
      const filas = sinError(
        await this.db.from("resenas_externas").select("id, id_externo, vino_id")
          .eq("fuente_id", this.fuenteId).order("id").range(d, d + 999),
        "leer reseñas",
      );
      for (const f of filas) this.previas.set(f.id_externo, f);
      if (filas.length < 1000) break;
    }
    this.log.info(`${this.previas.size} reseñas previas de la fuente`);
  }

  async guardar(lote: { r: ResenaExterna; e: EmparejamientoResena }[]) {
    if (lote.length === 0) return;
    const ahora = new Date().toISOString();
    const filas = lote.map(({ r, e }) => {
      const previa = this.previas.get(r.idExterno);
      // Si ya no se reconoce, se conserva el vínculo anterior mientras el vino exista.
      const anterior = previa?.vino_id && this.vinosVivos.has(previa.vino_id) ? previa.vino_id : null;
      const vinoId = e.vinoId ?? anterior;
      this.resumen.leidas++;
      if (vinoId) this.resumen.conVino++;
      else this.resumen.pendientes++;
      if (!previa) {
        this.resumen.nuevas++;
        this.contadores.nuevos++;
      } else if (!previa.vino_id && vinoId) this.contadores.actualizados++;
      else this.contadores.sinCambios++;
      return {
        fuente_id: this.fuenteId,
        id_externo: r.idExterno,
        vino_id: vinoId,
        medio: r.medio,
        autor: r.autor,
        titulo: r.titulo,
        nombre_leido: r.leido,
        anio: r.anio,
        puntos: r.puntos,
        escala_max: r.escala,
        url: r.url,
        fecha: r.fecha,
        motivo: e.vinoId ? e.motivo : anterior ? "vínculo anterior" : e.motivo,
        confianza: e.vinoId ? e.confianza : null,
        visto_por_ultima_vez: ahora,
      };
    });
    const guardadas = sinError(
      await this.db.from("resenas_externas").upsert(filas, { onConflict: "fuente_id,id_externo" }).select("id, id_externo, vino_id"),
      "guardar reseñas",
    );
    for (const f of guardadas) this.previas.set(f.id_externo, f);
  }
}
