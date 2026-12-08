// Spanish Wine Lover: notas de cata de vinos españoles con puntos sobre 100, en español.
// 1. Lee /notas-de-cata (una petición): todas las catas con puntos, vino, añada, tipo y D.O.
// 2. Para las catas que aún no están guardadas pide su ficha (bodega, fecha de cata y catador); las ya
//    guardadas reutilizan lo que se sabe, así que una ejecución normal hace pocas peticiones.
// 3. Empareja con el catálogo usando la bodega y guarda la reseña. Nunca crea bodegas; da de alta el
//    vino si la bodega es inequívoca y no tiene ninguno parecido (como los premios). Las pendientes se
//    reintentan cada mes. Solo hechos: nunca la nota de cata, el precio ni las fotos.
import type { Contexto } from "../../lib/ejecucion.ts";
import { ErrorHttp } from "../../lib/http.ts";
import { EmparejadorPremios } from "../../lib/premios.ts";
import { catalogoDeBd, catalogoDeJsonConNombres } from "../../lib/premios-catalogo.ts";
import { emparejarResena, GuardadoResenas, type EmparejamientoResena, type NombresCatalogo, type ResenaExterna } from "../../lib/resenas.ts";
import { MEDIO, parsearFicha, parsearListado, URL_LISTADO, type DatosFicha, type FilaListado } from "./parsear.ts";

export const SLUG_FUENTE = "spanish-wine-lover";

/** Guardado por lotes: si la ejecución se corta, lo leído hasta entonces no se pierde. */
const LOTE = 50;

export function resenaDe(f: FilaListado, d: DatosFicha): ResenaExterna {
  return {
    idExterno: `slug:${f.slug}`,
    leido: [f.vino, f.anio, f.tipo].filter(Boolean).join(" "),
    nombre: f.vino,
    anio: f.anio,
    region: f.region,
    puntos: f.puntos,
    escala: 100,
    url: f.url,
    titulo: null,
    fecha: d.fecha,
    autor: d.catador,
    medio: MEDIO,
    productor: d.bodega,
    categoria: f.tipo,
  };
}

export async function scraperSpanishWineLover(ctx: Contexto): Promise<void> {
  let emp: EmparejadorPremios;
  let nombres: NombresCatalogo = { vino: new Map(), bodega: new Map() };
  let guardado: GuardadoResenas | null = null;
  if (ctx.db) {
    const c = await catalogoDeBd(ctx.db);
    emp = c.emp;
    nombres = c.nombres;
    guardado = new GuardadoResenas(ctx.db, ctx.fuenteId!, ctx.log, ctx.contadores);
    await guardado.preparar();
    await guardado.permitirCrearVinos(emp);
  } else {
    if (!ctx.rutaBodegas) ctx.log.warn("Dry-run sin --bodegas: no hay catálogo con el que emparejar (todo quedará pendiente)");
    if (ctx.rutaBodegas) ({ emp, nombres } = await catalogoDeJsonConNombres(ctx.rutaBodegas));
    else emp = new EmparejadorPremios([], []);
  }
  ctx.log.info(`Catálogo: ${emp.totalBodegas} bodegas`);

  const filas = parsearListado((await ctx.http.get(URL_LISTADO)).texto);
  if (filas.length === 0) throw new Error("El listado de notas de cata llegó vacío (¿ha cambiado la web?)");
  ctx.log.info(`${filas.length} catas en el listado`);

  let leidas = 0;
  let conVino = 0;
  let fichas = 0;
  let lote: { r: ResenaExterna; e: EmparejamientoResena }[] = [];
  for (const f of filas) {
    if (ctx.limite != null && leidas >= ctx.limite) break;
    const previa = guardado?.previa(`slug:${f.slug}`);
    let datos: DatosFicha;
    if (previa?.productor) datos = { bodega: previa.productor, fecha: previa.fecha, catador: previa.autor };
    else {
      try {
        datos = parsearFicha((await ctx.http.get(f.url)).texto);
        fichas++;
      } catch (e) {
        // Una ficha retirada no detiene la fuente: la cata se guarda sin bodega.
        if (!(e instanceof ErrorHttp) || e.status !== 404) throw e;
        ctx.log.warn(`Ficha retirada: ${f.url}`);
        ctx.contadores.descartados++;
        continue;
      }
    }
    leidas++;
    const r = resenaDe(f, datos);
    const e = emparejarResena(emp, nombres, r);
    if (e.vinoId || e.crear) conVino++;
    ctx.log.debug(`${r.productor ?? "?"} | ${r.leido} → ${e.vinoId ? `vino ${e.vinoId} (${e.motivo})` : e.motivo}`);
    if (guardado) {
      lote.push({ r, e });
      if (lote.length >= LOTE) {
        await guardado.guardar(lote);
        lote = [];
      }
    } else {
      ctx.salida.push({ resena: r, emparejamiento: e });
      if (e.vinoId) ctx.contadores.nuevos++;
    }
  }
  if (guardado) await guardado.guardar(lote);
  ctx.log.info(`Resumen: ${leidas} reseñas (${fichas} fichas pedidas), ${conVino} con vino del catálogo, ${leidas - conVino} pendientes` +
    (guardado ? ` (${guardado.resumen.nuevas} nuevas, ${guardado.resumen.vinosCreados} vinos creados)` : " (dry-run)"));
}
