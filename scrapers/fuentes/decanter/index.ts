// Decanter World Wine Awards: medallas y puntos de los vinos españoles por edición.
// 1. Pide el JSON de resultados de España de cada edición (una petición por edición, el mismo que
//    usa la web pública awards.decanter.com).
// 2. Empareja cada vino con el catálogo (bodega por productor + nombre del vino); si la bodega es
//    inequívoca y el vino no está, lo crea (lib/premios.ts), como el Concours Mondial.
// 3. Guarda el premio (medalla, puntos, distinción, añada, edición y enlace a la ficha pública).
import type { Contexto } from "../../lib/ejecucion.ts";
import { ClienteHttp } from "../../lib/http.ts";
import { EmparejadorPremios, GuardadoPremios, type PremioLeido, type ResultadoPremio } from "../../lib/premios.ts";
import { catalogoDeBd, catalogoDeJson } from "../../lib/premios-catalogo.ts";
import { LimitadorPorHost } from "../../lib/rate-limit.ts";
import { DISTINCIONES, parsearResultados, premioDwwa, urlResultados } from "./parsear.ts";

export const SLUG_FUENTE = "decanter-wwa";
export const SLUG_CERTAMEN = "decanter-wwa";

/** Primera edición con resultados en el servicio público (2018, comprobado el 2026-11-30). */
export const PRIMERA_EDICION = 2018;

/** `--ediciones 2018-2026` o `2025,2026`; por defecto, la del año y la anterior (las que cambian). */
export function edicionesDecanter(opcion: string | undefined, hoy = new Date()): number[] {
  const actual = hoy.getUTCFullYear();
  if (!opcion) return [actual - 1, actual];
  if (opcion === "todas") opcion = `${PRIMERA_EDICION}-${actual}`;
  const out = new Set<number>();
  for (const parte of opcion.split(",")) {
    const m = parte.trim().match(/^(\d{4})(?:-(\d{4}))?$/);
    if (!m) throw new Error(`--ediciones: «${parte}» no es un año ni un rango (2018-2026)`);
    const [a, b] = [Number(m[1]), Number(m[2] ?? m[1])];
    for (let y = Math.min(a, b); y <= Math.max(a, b); y++) out.add(y);
  }
  return [...out].sort();
}

const LOTE = 200;

export async function scraperDecanter(ctx: Contexto): Promise<void> {
  // Una petición por edición; aun así, ritmo tranquilo (10 s) como con el Concours Mondial.
  if (ctx.http.peticiones === 0 && ctx.http instanceof ClienteHttp) {
    ctx.http = new ClienteHttp({ log: ctx.log, limitador: new LimitadorPorHost({ minMs: 10_000, maxMs: 12_000 }), timeoutMs: 90_000 });
  }
  const ediciones = edicionesDecanter(ctx.opciones.ediciones);
  ctx.log.info(`Ediciones: ${ediciones.join(", ")}`);

  let emp: EmparejadorPremios;
  let guardado: GuardadoPremios | null = null;
  if (ctx.db) {
    guardado = new GuardadoPremios(ctx.db, ctx.fuenteId!, ctx.log, ctx.contadores);
    let vinos: string[] = [];
    emp = await guardado.preparar(SLUG_CERTAMEN, async (db) => {
      const c = await catalogoDeBd(db);
      vinos = c.vinos;
      return c.emp;
    });
    guardado.conocerVinos(vinos);
  } else {
    if (!ctx.rutaBodegas) ctx.log.warn("Dry-run sin --bodegas: no hay catálogo con el que emparejar (todo quedará pendiente)");
    emp = ctx.rutaBodegas ? await catalogoDeJson(ctx.rutaBodegas) : new EmparejadorPremios([], []);
  }

  let leidos = 0;
  const vinosNuevos = new Set<string>();
  for (const edicion of ediciones) {
    const resultados = parsearResultados((await ctx.http.get(urlResultados(edicion))).texto);
    let enEdicion = 0;
    let lote: { p: PremioLeido; r: ResultadoPremio | { estado: "descartado"; motivo: string } }[] = [];
    for (const res of resultados) {
      if (ctx.limite != null && leidos >= ctx.limite) break;
      if (res.country && res.country !== "Spain") continue;
      const p = premioDwwa(res, edicion);
      if (!p) {
        if (!(res.award in DISTINCIONES)) ctx.log.debug(`Sin premio (award ${res.award}): ${res.producer} ${res.name}`);
        continue;
      }
      leidos++;
      enEdicion++;
      const r = guardado ? guardado.resolver(p, emp) : emp.emparejar(p);
      lote.push({ p, r });
      if (!guardado) {
        ctx.salida.push({ premio: { ...p, crudo: undefined }, emparejamiento: r });
        if (r.estado === "emparejado" || r.estado === "crear") ctx.contadores.nuevos++;
        else if (r.estado === "revision") ctx.contadores.revision++;
        if (r.estado === "crear") vinosNuevos.add(`${r.bodegaId}|${r.nuevo!.nombre}`);
      }
      ctx.log.debug(`${edicion} ${p.distincion}: ${p.nombre} ${p.anio ?? "NV"} (${p.productor ?? "?"}) → ${r.estado} (${r.motivo})`);
      if (guardado && lote.length >= LOTE) {
        await guardado.guardarLote(lote);
        lote = [];
      }
    }
    if (guardado && lote.length) await guardado.guardarLote(lote);
    if (enEdicion === 0) ctx.log.warn(`Edición ${edicion}: sin resultados de España (¿aún no publicada?)`);
    ctx.log.info(`Edición ${edicion}: ${enEdicion} premios`);
    if (ctx.limite != null && leidos >= ctx.limite) break;
  }
  if (guardado) {
    ctx.log.info(`Resumen: ${leidos} premios leídos, ${guardado.resumen.emparejados} con vino del catálogo ` +
      `(${guardado.resumen.vinosCreados} vinos creados), ` +
      `${ctx.contadores.revision} a revisión, ${guardado.resumen.pendientes} pendientes (vino o bodega fuera del catálogo)`);
  } else {
    const emparejados = ctx.contadores.nuevos;
    ctx.log.info(`Resumen (dry-run): ${leidos} premios, ${emparejados} emparejados (${vinosNuevos.size} vinos a crear), ${ctx.contadores.revision} a revisión, ` +
      `${leidos - emparejados - ctx.contadores.revision} pendientes`);
  }
}
