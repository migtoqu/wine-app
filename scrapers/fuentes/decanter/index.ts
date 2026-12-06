// Decanter World Wine Awards: medallas y puntos por edición, de España y de los grandes países productores.
// 1. Pide el JSON de resultados de cada país y edición (una petición por país y edición, el mismo que
//    usa la web pública awards.decanter.com).
// 2. Empareja cada vino con el catálogo (bodega por productor + nombre del vino); si la bodega es
//    inequívoca y el vino no está, lo crea (lib/premios.ts), como el Concours Mondial. Las distinciones
//    más altas (Platinum, Best in Show, trofeos) crean también la bodega si no hay ninguna parecida.
// 3. Guarda el premio (medalla, puntos, distinción, añada, edición y enlace a la ficha pública).
//    Fuera de España solo se guardan los premios destacados y los de vinos que ya están en el catálogo:
//    el resto no se registra (serían decenas de miles de filas pendientes sin uso).
import type { Contexto } from "../../lib/ejecucion.ts";
import { ClienteHttp } from "../../lib/http.ts";
import { EmparejadorPremios, GuardadoPremios, premioDestacado, type PremioLeido, type ResultadoPremio } from "../../lib/premios.ts";
import { catalogoDeBd, catalogoDeJson } from "../../lib/premios-catalogo.ts";
import { LimitadorPorHost } from "../../lib/rate-limit.ts";
import { DISTINCIONES, PAISES, parsearResultados, premioDwwa, urlResultados } from "./parsear.ts";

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

/** `--paises Spain,France` o «todos» (por defecto, todos los de PAISES). */
export function paisesDecanter(opcion: string | undefined): string[] {
  const todos = Object.keys(PAISES);
  if (!opcion || opcion === "todos") return todos;
  const pedidos = opcion.split(",").map((x) => x.trim()).filter(Boolean);
  for (const p of pedidos) {
    if (!(p in PAISES)) throw new Error(`--paises: «${p}» no está entre ${todos.join(", ")}`);
  }
  return pedidos;
}

/** Orden de lectura: primero las distinciones más altas (crean la bodega; los premios menores de
 *  la misma bodega la encuentran ya en la misma ejecución). */
function porDistincion(a: { award: number }, b: { award: number }): number {
  const ka = a.award in DISTINCIONES ? a.award : 99;
  const kb = b.award in DISTINCIONES ? b.award : 99;
  return ka - kb;
}

const LOTE = 200;

export async function scraperDecanter(ctx: Contexto): Promise<void> {
  // Una petición por edición; aun así, ritmo tranquilo (10 s) como con el Concours Mondial.
  if (ctx.http.peticiones === 0 && ctx.http instanceof ClienteHttp) {
    ctx.http = new ClienteHttp({ log: ctx.log, limitador: new LimitadorPorHost({ minMs: 10_000, maxMs: 12_000 }), timeoutMs: 90_000 });
  }
  const ediciones = edicionesDecanter(ctx.opciones.ediciones);
  const paises = paisesDecanter(ctx.opciones.paises);
  ctx.log.info(`Ediciones: ${ediciones.join(", ")}; países: ${paises.join(", ")}`);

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
  emp.permitirCrearBodegas(true);

  let leidos = 0;
  let ignorados = 0;
  const vinosNuevos = new Set<string>();
  const bodegasNuevas = new Set<string>();
  fuera: for (const edicion of ediciones) {
    for (const nombrePais of paises) {
      const iso = PAISES[nombrePais]!;
      const resultados = parsearResultados((await ctx.http.get(urlResultados(edicion, nombrePais))).texto).sort(porDistincion);
      let enEdicion = 0;
      let lote: { p: PremioLeido; r: ResultadoPremio | { estado: "descartado"; motivo: string } }[] = [];
      for (const res of resultados) {
        if (ctx.limite != null && leidos >= ctx.limite) break;
        if (res.country && res.country !== nombrePais) continue;
        const p = premioDwwa(res, edicion);
        if (!p) {
          if (!(res.award in DISTINCIONES)) ctx.log.debug(`Sin premio (award ${res.award}): ${res.producer} ${res.name}`);
          continue;
        }
        const r = guardado ? guardado.resolver(p, emp) : emp.emparejar(p);
        // Fuera de España: solo lo destacado o lo que ya está en el catálogo.
        if (iso !== "ES" && !premioDestacado(p) && r.estado !== "emparejado" && r.estado !== "crear") {
          ignorados++;
          continue;
        }
        leidos++;
        enEdicion++;
        lote.push({ p, r });
        if (!guardado) {
          ctx.salida.push({ premio: { ...p, crudo: undefined }, emparejamiento: r });
          if (r.estado === "emparejado" || r.estado === "crear") ctx.contadores.nuevos++;
          else if (r.estado === "revision") ctx.contadores.revision++;
          if (r.estado === "crear") {
            vinosNuevos.add(`${r.bodegaId ?? r.nuevaBodega?.nombre}|${r.nuevo!.nombre}`);
            // En dry-run no se crea nada: se recuerda la bodega para que sus otros premios la encuentren.
            if (r.nuevaBodega && !bodegasNuevas.has(`${iso}|${r.nuevaBodega.nombre}`)) {
              bodegasNuevas.add(`${iso}|${r.nuevaBodega.nombre}`);
              emp.anadirBodega({ id: `dry:${iso}:${r.nuevaBodega.nombre}`, nombre: r.nuevaBodega.nombre, pais: iso });
            }
          }
        }
        ctx.log.debug(`${edicion} ${nombrePais} ${p.distincion}: ${p.nombre} ${p.anio ?? "NV"} (${p.productor ?? "?"}) → ${r.estado} (${r.motivo})`);
        // Una bodega nueva se guarda en el acto: los premios siguientes de su productor la encuentran.
        if (guardado && (lote.length >= LOTE || (r.estado === "crear" && r.nuevaBodega))) {
          await guardado.guardarLote(lote);
          lote = [];
        }
      }
      if (guardado && lote.length) await guardado.guardarLote(lote);
      if (resultados.length === 0) ctx.log.warn(`Edición ${edicion}, ${nombrePais}: sin resultados (¿aún no publicada?)`);
      ctx.log.info(`Edición ${edicion}, ${nombrePais}: ${enEdicion} premios`);
      if (ctx.limite != null && leidos >= ctx.limite) break fuera;
    }
  }
  ctx.log.info(`Fuera de España, ${ignorados} premios no destacados de vinos fuera del catálogo: no se registran`);
  if (guardado) {
    ctx.log.info(`Resumen: ${leidos} premios leídos, ${guardado.resumen.emparejados} con vino del catálogo ` +
      `(${guardado.resumen.vinosCreados} vinos y ${guardado.resumen.bodegasCreadas} bodegas creados), ` +
      `${ctx.contadores.revision} a revisión, ${guardado.resumen.pendientes} pendientes (vino o bodega fuera del catálogo)`);
  } else {
    const emparejados = ctx.contadores.nuevos;
    ctx.log.info(`Resumen (dry-run): ${leidos} premios, ${emparejados} emparejados (${vinosNuevos.size} vinos y ${bodegasNuevas.size} bodegas a crear), ${ctx.contadores.revision} a revisión, ` +
      `${leidos - emparejados - ctx.contadores.revision} pendientes`);
  }
}
