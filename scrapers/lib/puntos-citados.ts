// Puntos de guías citados por terceros (migración 20261130170000_puntos_citados).
// Peñín, Parker, Suckling, Atkin… no se pueden leer en su origen (de pago, con cuenta o con muro
// antibots: ver docs/SOURCES.md §9.2), pero algunas tiendas publican esos puntos en la ficha del
// vino («94/100 Robert Parker»). Se guardan como premio de la guía, sin edición (la tienda no la
// da), con la añada de la ficha, la mención «Según <tienda>» y el enlace a la ficha de la tienda.
// Solo cuando la ficha ya quedó emparejada con un vino del catálogo: una cita nunca crea nada.
import { sinError, type ClienteDb } from "./db.ts";
import type { Log } from "./log.ts";
import { claveTexto } from "./texto.ts";

/** Una puntuación tal como la cita la tienda. */
export interface PuntuacionCitada {
  /** Slug del certamen (guía) en `certamenes`. */
  certamen: string;
  puntos: number;
  /** Texto original («94+/100 Robert Parker»). */
  texto: string;
}

/** Guías reconocidas: nombre (clave sin tildes ni signos) → slug y escala. */
export const GUIAS: { slug: string; escala: number; nombres: RegExp }[] = [
  { slug: "guia-penin", escala: 100, nombres: /^(guia )?penin$/ },
  { slug: "robert-parker", escala: 100, nombres: /^(robert )?parker( wine advocate)?$|^wine advocate$/ },
  { slug: "james-suckling", escala: 100, nombres: /^(james )?suckling$/ },
  { slug: "tim-atkin", escala: 100, nombres: /^tim atkin$/ },
  { slug: "vinous", escala: 100, nombres: /^vinous$/ },
  { slug: "wine-spectator", escala: 100, nombres: /^wine spectator$/ },
  { slug: "decanter", escala: 100, nombres: /^decanter$/ },
  { slug: "jancis-robinson", escala: 20, nombres: /^jancis robinson$/ },
  { slug: "jeb-dunnuck", escala: 100, nombres: /^jeb dunnuck$/ },
  { slug: "falstaff", escala: 100, nombres: /^falstaff$/ },
  { slug: "wine-enthusiast", escala: 100, nombres: /^wine enthusiast$/ },
  { slug: "guia-proensa", escala: 100, nombres: /^(guia )?proensa$/ },
];

/** «94/100 Robert Parker», «95+/100 Robert Parker», «17.5/20 Jancis Robinson» → cita (null si no es una guía conocida). */
export function parsearCita(texto: string, nombre?: string | null): PuntuacionCitada | null {
  const m = texto.trim().match(/^(\d{1,3}(?:[.,]\d)?)\s*\+?\s*\/\s*(\d{2,3})\s+(.+)$/);
  if (!m) return null;
  const puntos = Number(m[1]!.replace(",", "."));
  const escala = Number(m[2]);
  const clave = claveTexto((nombre ?? m[3]!).replace(/:/g, " ")).trim();
  const guia = GUIAS.find((g) => g.nombres.test(clave));
  if (!guia || escala !== guia.escala || !(puntos > 0 && puntos <= escala)) return null;
  return { certamen: guia.slug, puntos, texto: texto.trim() };
}

/** Clave estable de una cita dentro de su guía: tienda, producto y añada. */
export function idCita(tienda: string, producto: string, anio: number | null): string {
  return `${tienda}-${producto}-${anio ?? "sa"}`;
}

export class GuardadoCitas {
  private certamenes = new Map<string, string>();
  /** Citas guardadas en esta ejecución (para el resumen). */
  guardadas = 0;

  private db: ClienteDb;
  private fuenteId: string;
  private tienda: { slug: string; nombre: string };
  private log: Log;

  constructor(db: ClienteDb, fuenteId: string, tienda: { slug: string; nombre: string }, log: Log) {
    this.db = db;
    this.fuenteId = fuenteId;
    this.tienda = tienda;
    this.log = log;
  }

  async preparar(): Promise<void> {
    const filas = sinError(
      await this.db.from("certamenes").select("id, slug").in("slug", GUIAS.map((g) => g.slug)),
      "leer certámenes de guías",
    );
    for (const f of filas) this.certamenes.set(f.slug, f.id);
    const faltan = GUIAS.filter((g) => !this.certamenes.has(g.slug)).map((g) => g.slug);
    if (faltan.length) this.log.warn(`Guías sin certamen en la BD (¿falta la migración?): ${faltan.join(", ")}`);
  }

  /** Guarda (o refresca) las citas de una ficha ya emparejada con `vinoId`. */
  async guardar(
    ficha: { sku: string | null; url: string; anio: number | null; puntuaciones: PuntuacionCitada[] },
    vinoId: string,
    registroId: string | null,
  ): Promise<void> {
    if (!ficha.puntuaciones.length) return;
    const producto = ficha.sku ?? ficha.url;
    const vistas = new Set<string>();
    const filas = [];
    for (const c of ficha.puntuaciones) {
      const certamenId = this.certamenes.get(c.certamen);
      if (!certamenId || vistas.has(c.certamen)) continue;
      vistas.add(c.certamen);
      filas.push({
        certamen_id: certamenId,
        vino_id: vinoId,
        anio: ficha.anio,
        edicion: null,
        medalla: null,
        puntos: c.puntos,
        distincion: null,
        mencion: `Según ${this.tienda.nombre}`,
        url: ficha.url,
        id_externo: idCita(this.tienda.slug, producto, ficha.anio),
        fuente_id: this.fuenteId,
        registro_id: registroId,
        visto_por_ultima_vez: new Date().toISOString(),
      });
    }
    if (!filas.length) return;
    // oculto_admin no se toca: lo decide el admin.
    sinError(await this.db.from("premios").upsert(filas, { onConflict: "certamen_id,id_externo" }), "guardar puntos citados");
    this.guardadas += filas.length;
  }
}
