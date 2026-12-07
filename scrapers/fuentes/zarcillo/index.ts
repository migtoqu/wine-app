// Premios Zarcillo: Gran Zarcillo de Oro, Zarcillo de Oro y Zarcillo de Plata por edición.
// 1. Lee las dos páginas de ganadores de premioszarcillo.com y saca los PDF de cada edición y medalla.
// 2. Lee las tablas de los PDF (lib/pdf.ts + parsear.ts): marca, añada, bodega, grupo y D.O.
// 3. Empareja cada vino con el catálogo (bodega por nombre + nombre del vino); si la bodega es
//    inequívoca y el vino no está, lo crea (lib/premios.ts). El Gran Zarcillo de Oro crea también la
//    bodega si no hay ninguna parecida, como las distinciones más altas de Decanter.
// 4. Guarda el premio (medalla, distinción, añada, edición y enlace al PDF). Fuera de España, solo
//    lo destacado y los vinos que ya están en el catálogo.
import type { Contexto } from "../../lib/ejecucion.ts";
import { ClienteHttp } from "../../lib/http.ts";
import { trozosPdf } from "../../lib/pdf.ts";
import { EmparejadorPremios, GuardadoPremios, premioDestacado, type PremioLeido, type ResultadoPremio } from "../../lib/premios.ts";
import { catalogoDeBd, catalogoDeJson } from "../../lib/premios-catalogo.ts";
import { LimitadorPorHost } from "../../lib/rate-limit.ts";
import { enlacesPdf, filasDePdf, PAGINAS, premioZarcillo, PRIMERA_EDICION, type PdfZarcillo } from "./parsear.ts";

export const SLUG_FUENTE = "premios-zarcillo";
export const SLUG_CERTAMEN = "premios-zarcillo";

const ORDEN_MEDALLA = { gran_oro: 0, oro: 1, plata: 2, bronce: 3 } as const;

/**
 * Ediciones a leer de entre las publicadas: `--ediciones 2021-2025`, `2023,2025` o «todas»;
 * por defecto, las dos últimas (el concurso es bienal y la última puede completarse más tarde).
 */
export function edicionesZarcillo(opcion: string | undefined, publicadas: number[]): number[] {
  const legibles = [...new Set(publicadas)].filter((e) => e >= PRIMERA_EDICION).sort();
  if (!opcion) return legibles.slice(-2);
  if (opcion === "todas") return legibles;
  const pedidas = new Set<number>();
  for (const parte of opcion.split(",")) {
    const m = parte.trim().match(/^(\d{4})(?:-(\d{4}))?$/);
    if (!m) throw new Error(`--ediciones: «${parte}» no es un año ni un rango (2018-2025)`);
    const [a, b] = [Number(m[1]), Number(m[2] ?? m[1])];
    for (let y = Math.min(a, b); y <= Math.max(a, b); y++) pedidas.add(y);
  }
  return legibles.filter((e) => pedidas.has(e));
}

export async function scraperZarcillo(ctx: Contexto): Promise<void> {
  // Unas 15 peticiones en la carga histórica (2 páginas y un PDF por edición y medalla), a 5 s.
  if (ctx.http.peticiones === 0 && ctx.http instanceof ClienteHttp) {
    ctx.http = new ClienteHttp({ log: ctx.log, limitador: new LimitadorPorHost({ minMs: 5_000, maxMs: 7_000 }), timeoutMs: 90_000 });
  }

  const pdfs: PdfZarcillo[] = [];
  for (const pagina of PAGINAS) {
    for (const p of enlacesPdf((await ctx.http.get(pagina)).texto, pagina)) {
      if (!pdfs.some((o) => o.url === p.url)) pdfs.push(p);
    }
  }
  if (pdfs.length === 0) throw new Error("Sin PDF de ganadores en las páginas de premios (¿ha cambiado la web?)");
  const ediciones = edicionesZarcillo(ctx.opciones.ediciones, pdfs.map((p) => p.edicion));
  const aLeer = pdfs
    .filter((p) => ediciones.includes(p.edicion))
    .sort((a, b) => a.edicion - b.edicion || ORDEN_MEDALLA[a.medalla] - ORDEN_MEDALLA[b.medalla]);
  ctx.log.info(`Ediciones publicadas: ${[...new Set(pdfs.map((p) => p.edicion))].sort().join(", ")}; se leen ${ediciones.join(", ") || "ninguna"} (${aLeer.length} PDF)`);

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
  const vistos = new Set<string>();
  const vinosNuevos = new Set<string>();
  const bodegasNuevas = new Set<string>();
  fuera: for (const pdf of aLeer) {
    const res = await ctx.http.get(pdf.url);
    const filas = filasDePdf(await trozosPdf(res.bytes ?? new TextEncoder().encode(res.texto)));
    if (filas.length === 0) {
      ctx.log.warn(`${pdf.edicion} ${pdf.medalla}: el PDF no tiene una tabla legible (${pdf.url})`);
      continue;
    }
    let enPdf = 0;
    let lote: { p: PremioLeido; r: ResultadoPremio | { estado: "descartado"; motivo: string } }[] = [];
    for (const fila of filas) {
      if (ctx.limite != null && leidos >= ctx.limite) break;
      const p = premioZarcillo(fila, pdf);
      // Un Gran Zarcillo de Oro sale también entre los oros: se queda con la medalla más alta.
      if (vistos.has(p.idExterno)) continue;
      vistos.add(p.idExterno);
      const r = guardado ? guardado.resolver(p, emp) : emp.emparejar(p);
      if (p.pais !== "ES" && !premioDestacado(p) && r.estado !== "emparejado" && r.estado !== "crear") {
        ignorados++;
        continue;
      }
      leidos++;
      enPdf++;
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
      ctx.log.debug(`${pdf.edicion} ${p.distincion}: ${p.nombre} ${p.anio ?? "S/A"} (${p.productor}, ${p.pais}) → ${r.estado} (${r.motivo})`);
      // Una bodega nueva se guarda en el acto: los premios siguientes de su bodega la encuentran.
      if (guardado && (lote.length >= 200 || (r.estado === "crear" && r.nuevaBodega))) {
        await guardado.guardarLote(lote);
        lote = [];
      }
    }
    if (guardado && lote.length) await guardado.guardarLote(lote);
    ctx.log.info(`${pdf.edicion} ${pdf.medalla}: ${filas.length} filas, ${enPdf} premios`);
    if (ctx.limite != null && leidos >= ctx.limite) break fuera;
  }
  ctx.log.info(`Fuera de España, ${ignorados} premios no destacados de vinos fuera del catálogo: no se registran`);
  if (guardado) {
    ctx.log.info(`Resumen: ${leidos} premios leídos, ${guardado.resumen.emparejados} con vino del catálogo ` +
      `(${guardado.resumen.vinosCreados} vinos y ${guardado.resumen.bodegasCreadas} bodegas creados), ` +
      `${ctx.contadores.revision} a revisión, ${guardado.resumen.pendientes} pendientes (vino o bodega fuera del catálogo)`);
  } else {
    const emparejados = ctx.contadores.nuevos;
    ctx.log.info(`Resumen (dry-run): ${leidos} premios, ${emparejados} emparejados (${vinosNuevos.size} vinos y ${bodegasNuevas.size} bodegas a crear), ` +
      `${ctx.contadores.revision} a revisión, ${leidos - emparejados - ctx.contadores.revision} pendientes`);
  }
}
