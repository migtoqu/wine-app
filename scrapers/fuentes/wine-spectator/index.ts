// Wine Spectator Top 100: los 100 vinos del año de la revista (puntuación y puesto), de todo el mundo.
// 1. Pide la portada de top100-list.winespectator.com, su JS principal (lista del año en curso y mapa
//    de los trozos con las de años anteriores) y el trozo de cada año pedido.
// 2. Empareja cada vino con el catálogo (bodega por productor + nombre del vino). Todos son vinos de
//    renombre: si la bodega no está y no hay ninguna parecida del mismo país, se crea con el vino.
// 3. Guarda el premio (puntos sobre 100, «Top 100 · n.º N», año de la lista y añada).
// Solo hechos: nunca la nota de cata ni la imagen de la etiqueta.
import type { Contexto } from "../../lib/ejecucion.ts";
import { sinError } from "../../lib/db.ts";
import { ClienteHttp } from "../../lib/http.ts";
import { EmparejadorPremios, GuardadoPremios, type PremioLeido, type ResultadoPremio } from "../../lib/premios.ts";
import { catalogoDeBd, catalogoDeJson } from "../../lib/premios-catalogo.ts";
import { LimitadorPorHost } from "../../lib/rate-limit.ts";
import { readFile } from "node:fs/promises";
import { BASE, listasDeJs, premioWs, scriptPrincipal, trozosPorAnio, type VinoWs } from "./parsear.ts";

export const SLUG_FUENTE = "wine-spectator-top100";
export const SLUG_CERTAMEN = "wine-spectator-top-100";

/** Primera lista publicada (1988). */
export const PRIMERA_EDICION = 1988;

/** `--ediciones 2010-2026` o `2025,2026` o «todas»; por defecto, la del año y la anterior (sale en noviembre). */
export function edicionesWs(opcion: string | undefined, hoy = new Date()): number[] {
  const actual = hoy.getUTCFullYear();
  if (!opcion) return [actual - 1, actual];
  if (opcion === "todas") opcion = `${PRIMERA_EDICION}-${actual}`;
  const out = new Set<number>();
  for (const parte of opcion.split(",")) {
    const m = parte.trim().match(/^(\d{4})(?:-(\d{4}))?$/);
    if (!m) throw new Error(`--ediciones: «${parte}» no es un año ni un rango (2010-2026)`);
    const [a, b] = [Number(m[1]), Number(m[2] ?? m[1])];
    for (let y = Math.min(a, b); y <= Math.max(a, b); y++) out.add(y);
  }
  return [...out].sort();
}

export async function scraperWineSpectator(ctx: Contexto): Promise<void> {
  if (ctx.http.peticiones === 0 && ctx.http instanceof ClienteHttp) {
    ctx.http = new ClienteHttp({ log: ctx.log, limitador: new LimitadorPorHost({ minMs: 5_000, maxMs: 7_000 }), timeoutMs: 60_000 });
  }
  const ediciones = edicionesWs(ctx.opciones.ediciones);
  ctx.log.info(`Listas: ${ediciones.join(", ")}`);
  await ctx.http.comprobarRobots(BASE);

  let emp: EmparejadorPremios;
  let guardado: GuardadoPremios | null = null;
  // Nombres de D.O. españolas, para quitarlos del nombre del vino («Rioja Pies Rotos» → «Pies Rotos»).
  let dos: string[] = [];
  if (ctx.db) {
    const db = ctx.db;
    guardado = new GuardadoPremios(db, ctx.fuenteId!, ctx.log, ctx.contadores);
    let vinos: string[] = [];
    emp = await guardado.preparar(SLUG_CERTAMEN, async (d) => {
      const c = await catalogoDeBd(d);
      vinos = c.vinos;
      return c.emp;
    });
    guardado.conocerVinos(vinos);
    dos = (sinError(await db.from("denominaciones").select("nombre"), "leer denominaciones") ?? []).map((d) => d.nombre);
  } else {
    if (!ctx.rutaBodegas) ctx.log.warn("Dry-run sin --bodegas: no hay catálogo con el que emparejar (todo quedará pendiente)");
    emp = ctx.rutaBodegas ? await catalogoDeJson(ctx.rutaBodegas) : new EmparejadorPremios([], []);
    if (ctx.rutaBodegas) {
      const json = JSON.parse(await readFile(ctx.rutaBodegas, "utf8")) as { vinos?: { denominacion?: string | null }[] };
      dos = [...new Set((json.vinos ?? []).map((v) => v.denominacion).filter((d): d is string => !!d))];
    }
  }
  emp.permitirCrearBodegas(true);

  const portada = (await ctx.http.get(BASE)).texto;
  const urlMain = scriptPrincipal(portada);
  if (!urlMain) throw new Error("No se encuentra el JS principal en la portada (¿ha cambiado la web?)");
  const main = (await ctx.http.get(urlMain)).texto;
  const trozos = trozosPorAnio(main);
  const enMain = new Map<number, VinoWs[]>();
  for (const l of listasDeJs(main)) if (l[0]) enMain.set(l[0].top100_year, l);
  ctx.log.info(`Listas disponibles: ${trozos.size} en trozos y ${[...enMain.keys()].join(", ") || "ninguna"} en el JS principal`);
  if (trozos.size === 0 && enMain.size === 0) throw new Error("Sin listas en el JS (¿ha cambiado la web?)");

  let leidos = 0;
  const vinosNuevos = new Set<string>();
  const bodegasNuevas = new Set<string>();
  for (const edicion of ediciones) {
    let lista = enMain.get(edicion);
    if (!lista && trozos.has(edicion)) {
      lista = listasDeJs((await ctx.http.get(trozos.get(edicion)!)).texto).find((l) => l[0]?.top100_year === edicion);
    }
    if (!lista) {
      ctx.log.warn(`Lista ${edicion}: no publicada o no encontrada`);
      continue;
    }
    let lote: { p: PremioLeido; r: ResultadoPremio | { estado: "descartado"; motivo: string } }[] = [];
    let enEdicion = 0;
    for (const v of [...lista].sort((a, b) => a.top100_rank - b.top100_rank)) {
      if (ctx.limite != null && leidos >= ctx.limite) break;
      const p = premioWs(v, dos);
      if (!p) {
        ctx.log.warn(`Lista ${edicion}, n.º ${v.top100_rank}: sin país conocido o sin datos (${v.country}: ${v.winery_full} ${v.wine_full})`);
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
        if (r.estado === "crear") {
          vinosNuevos.add(`${r.bodegaId ?? r.nuevaBodega?.nombre}|${r.nuevo!.nombre}`);
          if (r.nuevaBodega && !bodegasNuevas.has(`${p.pais}|${r.nuevaBodega.nombre}`)) {
            bodegasNuevas.add(`${p.pais}|${r.nuevaBodega.nombre}`);
            emp.anadirBodega({ id: `dry:${p.pais}:${r.nuevaBodega.nombre}`, nombre: r.nuevaBodega.nombre, pais: p.pais! });
          }
        }
      }
      ctx.log.debug(`${edicion} n.º ${v.top100_rank} ${p.pais}: ${p.productor} · ${p.nombre} ${p.anio ?? "NV"} → ${r.estado} (${r.motivo})`);
      // Una bodega nueva se guarda en el acto: los vinos siguientes de su productor la encuentran.
      if (guardado && r.estado === "crear" && r.nuevaBodega) {
        await guardado.guardarLote(lote);
        lote = [];
      }
    }
    if (guardado && lote.length) await guardado.guardarLote(lote);
    ctx.log.info(`Lista ${edicion}: ${enEdicion} vinos`);
    if (ctx.limite != null && leidos >= ctx.limite) break;
  }
  if (guardado) {
    ctx.log.info(`Resumen: ${leidos} vinos leídos, ${guardado.resumen.emparejados} con vino del catálogo ` +
      `(${guardado.resumen.vinosCreados} vinos y ${guardado.resumen.bodegasCreadas} bodegas creados), ` +
      `${ctx.contadores.revision} a revisión, ${guardado.resumen.pendientes} pendientes`);
  } else {
    const emparejados = ctx.contadores.nuevos;
    ctx.log.info(`Resumen (dry-run): ${leidos} vinos, ${emparejados} emparejados (${vinosNuevos.size} vinos y ${bodegasNuevas.size} bodegas a crear), ` +
      `${ctx.contadores.revision} a revisión, ${leidos - emparejados - ctx.contadores.revision} pendientes`);
  }
}
