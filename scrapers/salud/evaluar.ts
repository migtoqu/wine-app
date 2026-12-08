// Salud de las fuentes: qué scrapers fallan, se quedan colgados o llevan demasiado sin ejecutarse.
// Lógica pura (sin BD) para poder probarla; `index.ts` la alimenta y escribe el informe.

export interface FuenteSalud {
  id: string;
  slug: string;
  nombre: string;
  tipo: string;
  frecuencia: string;
}

export interface EjecucionSalud {
  fuente_id: string;
  inicio: string;
  estado: "ok" | "parcial" | "error" | "en_curso";
  run_url: string | null;
}

export type TipoProblema = "error" | "parcial" | "colgada" | "sin_ejecutar" | "nunca";

export interface Problema {
  slug: string;
  nombre: string;
  tipo: TipoProblema;
  detalle: string;
  /** Fecha (ISO) de la última ejecución, si la hay. */
  ultima: string | null;
  runUrl: string | null;
}

/** Días máximos sin ejecución según la frecuencia de la fuente (con margen para el cron). */
const MARGEN_DIAS: Record<string, number> = { diaria: 3, semanal: 10, mensual: 35 };
/** Una ejecución en curso más de esto se da por colgada (el tope de los workflows es 6 h). */
const COLGADA_HORAS = 7;

const DIA_MS = 86_400_000;

/**
 * Las fuentes de tipo `bodega` (una por web) se ejecutan dentro de `webs-bodegas`, y las manuales
 * no tienen cron: no se vigilan por separado.
 */
export function vigilada(f: FuenteSalud): boolean {
  return f.tipo !== "bodega" && f.frecuencia in MARGEN_DIAS;
}

export function evaluarSalud(fuentes: FuenteSalud[], ejecuciones: EjecucionSalud[], ahora: Date): Problema[] {
  const porFuente = new Map<string, EjecucionSalud[]>();
  for (const e of ejecuciones) {
    const l = porFuente.get(e.fuente_id) ?? [];
    l.push(e);
    porFuente.set(e.fuente_id, l);
  }
  const problemas: Problema[] = [];
  for (const f of fuentes.filter(vigilada)) {
    const runs = (porFuente.get(f.id) ?? []).sort((a, b) => b.inicio.localeCompare(a.inicio));
    const base = { slug: f.slug, nombre: f.nombre };
    const ultima = runs[0];
    if (!ultima) {
      problemas.push({ ...base, tipo: "nunca", detalle: "No consta ninguna ejecución", ultima: null, runUrl: null });
      continue;
    }
    const dias = (ahora.getTime() - new Date(ultima.inicio).getTime()) / DIA_MS;
    const p = { ...base, ultima: ultima.inicio, runUrl: ultima.run_url };
    if (ultima.estado === "en_curso" && dias * 24 > COLGADA_HORAS) {
      problemas.push({ ...p, tipo: "colgada", detalle: `En curso desde hace ${Math.round(dias * 24)} h` });
    } else if (ultima.estado === "error") {
      const seguidas = rachaDe(runs, "error");
      problemas.push({ ...p, tipo: "error", detalle: seguidas > 1 ? `Error en las ${seguidas} últimas ejecuciones` : "Error en la última ejecución" });
    } else if (ultima.estado === "parcial" && rachaDe(runs, "parcial") >= 2) {
      // Una ejecución parcial suelta es normal (tope de peticiones, una web caída): se avisa si se repite.
      problemas.push({ ...p, tipo: "parcial", detalle: `Parcial en las ${rachaDe(runs, "parcial")} últimas ejecuciones` });
    }
    const margen = MARGEN_DIAS[f.frecuencia]!;
    if (dias > margen && ultima.estado !== "en_curso") {
      problemas.push({ ...p, tipo: "sin_ejecutar", detalle: `Sin ejecutarse desde hace ${Math.floor(dias)} días (${f.frecuencia})` });
    }
  }
  const orden: TipoProblema[] = ["error", "colgada", "sin_ejecutar", "nunca", "parcial"];
  return problemas.sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo) || a.slug.localeCompare(b.slug));
}

function rachaDe(runs: EjecucionSalud[], estado: EjecucionSalud["estado"]): number {
  let n = 0;
  for (const r of runs) {
    if (r.estado !== estado) break;
    n++;
  }
  return n;
}

const ETIQUETA: Record<TipoProblema, string> = {
  error: "Error",
  colgada: "Colgada",
  sin_ejecutar: "Sin ejecutarse",
  nunca: "Nunca ejecutada",
  parcial: "Parcial",
};

/** Un error de la web (tabla errores_web) visto en las últimas 24 h. */
export interface ErrorWebSalud {
  origen: string;
  ruta: string;
  mensaje: string;
  veces: number;
  ultimo: string;
}

/** Celda de tabla Markdown: una línea, sin barras que rompan la tabla, acotada. */
function celda(s: string, max = 160): string {
  const t = s.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Cuerpo de la issue (Markdown). Vacío si no hay problemas ni errores de la web. */
export function informeSalud(problemas: Problema[], vigiladas: number, ahora: Date, erroresWeb: ErrorWebSalud[] = []): string {
  if (!problemas.length && !erroresWeb.length) return "";
  const partes: string[] = [];
  if (problemas.length) {
    const filas = problemas.map((p) => {
      const fecha = p.ultima ? p.ultima.slice(0, 10) : "—";
      const enlace = p.runUrl ? ` ([ejecución](${p.runUrl}))` : "";
      return `| \`${p.slug}\` | ${ETIQUETA[p.tipo]} | ${p.detalle}${enlace} | ${fecha} |`;
    });
    partes.push(
      `Revisión automática del ${ahora.toISOString().slice(0, 10)}: ${problemas.length} aviso(s) en ${vigiladas} fuentes vigiladas.`,
      "",
      "| Fuente | Estado | Detalle | Última ejecución |",
      "| --- | --- | --- | --- |",
      ...filas,
      "",
    );
  } else {
    partes.push(`Revisión automática del ${ahora.toISOString().slice(0, 10)}: las ${vigiladas} fuentes vigiladas están bien.`, "");
  }
  if (erroresWeb.length) {
    const total = erroresWeb.reduce((n, e) => n + e.veces, 0);
    partes.push(
      `### Errores de la web en las últimas 24 h (${erroresWeb.length} distintos, ${total} en total)`,
      "",
      "| Ruta | Origen | Error | Veces | Última vez |",
      "| --- | --- | --- | --- | --- |",
      ...erroresWeb.map(
        (e) => `| \`${celda(e.ruta || "—", 80)}\` | ${e.origen} | ${celda(e.mensaje)} | ${e.veces} | ${e.ultimo.slice(0, 16).replace("T", " ")} |`,
      ),
      "",
      "El detalle y el botón de «resuelto» están en `/admin/errores`.",
      "",
    );
  }
  partes.push(
    "Esta issue la mantiene el workflow «Salud de las fuentes»: se actualiza cada día y se cierra sola cuando todo vuelve a estar bien. El detalle de cada ejecución está en `/admin/ejecuciones`.",
  );
  return partes.join("\n");
}
