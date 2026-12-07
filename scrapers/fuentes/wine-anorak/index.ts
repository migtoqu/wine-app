// Wine Anorak (Jamie Goode): reseñas de vinos españoles con puntos sobre 100.
// 1. Pide los artículos de la categoría Spain a la API pública de WordPress (100 por página).
// 2. Saca de cada artículo los vinos reseñados (cabecera en negrita y puntos) y los empareja con el
//    catálogo probando los cortes productor | vino. Nunca crea bodegas ni vinos.
// 3. Guarda la reseña (medio, autor, título y fecha del artículo, puntos, añada y enlace).
// Solo hechos: nunca la nota de cata ni las fotos.
import type { Contexto } from "../../lib/ejecucion.ts";
import { ClienteHttp } from "../../lib/http.ts";
import { EmparejadorPremios } from "../../lib/premios.ts";
import { catalogoDeBd, catalogoDeJsonConNombres } from "../../lib/premios-catalogo.ts";
import { LimitadorPorHost } from "../../lib/rate-limit.ts";
import { emparejarResena, GuardadoResenas, type EmparejamientoResena, type NombresCatalogo, type ResenaExterna } from "../../lib/resenas.ts";
import { AUTOR, BASE, CATEGORIA_SPAIN, MEDIO, resenasDeArticulo, type ArticuloWp } from "./parsear.ts";

export const SLUG_FUENTE = "wine-anorak";

const POR_PAGINA = 100;
/** Tope de páginas por ejecución (hoy son 2). */
const MAX_PAGINAS = 20;

export function urlPagina(pagina: number): string {
  return `${BASE}/wp-json/wp/v2/posts?categories=${CATEGORIA_SPAIN}&per_page=${POR_PAGINA}&page=${pagina}` +
    `&orderby=date&order=desc&_fields=id,date,link,title,content`;
}

export async function scraperWineAnorak(ctx: Contexto): Promise<void> {
  if (ctx.http.peticiones === 0 && ctx.http instanceof ClienteHttp) {
    ctx.http = new ClienteHttp({ log: ctx.log, limitador: new LimitadorPorHost({ minMs: 6_000, maxMs: 8_000 }), timeoutMs: 60_000 });
  }
  let emp: EmparejadorPremios;
  let nombres: NombresCatalogo = { vino: new Map(), bodega: new Map() };
  let guardado: GuardadoResenas | null = null;
  if (ctx.db) {
    const c = await catalogoDeBd(ctx.db);
    emp = c.emp;
    nombres = c.nombres;
    guardado = new GuardadoResenas(ctx.db, ctx.fuenteId!, ctx.log, ctx.contadores);
    await guardado.preparar();
  } else {
    if (!ctx.rutaBodegas) ctx.log.warn("Dry-run sin --bodegas: no hay catálogo con el que emparejar (todo quedará pendiente)");
    if (ctx.rutaBodegas) ({ emp, nombres } = await catalogoDeJsonConNombres(ctx.rutaBodegas));
    else emp = new EmparejadorPremios([], []);
  }
  ctx.log.info(`Catálogo: ${emp.totalBodegas} bodegas`);

  let leidas = 0;
  let conVino = 0;
  let articulos = 0;
  let totalPaginas = 1;
  for (let pagina = 1; pagina <= Math.min(totalPaginas, MAX_PAGINAS); pagina++) {
    const res = await ctx.http.get(urlPagina(pagina));
    totalPaginas = Number(res.cabeceras?.get("x-wp-totalpages") ?? "1") || 1;
    const posts = JSON.parse(res.texto) as ArticuloWp[];
    if (!Array.isArray(posts)) throw new Error("La API no devolvió una lista de artículos (¿ha cambiado la web?)");
    const lote: { r: ResenaExterna; e: EmparejamientoResena }[] = [];
    for (const a of posts) {
      articulos++;
      for (const l of resenasDeArticulo(a)) {
        if (ctx.limite != null && leidas >= ctx.limite) break;
        leidas++;
        const r: ResenaExterna = {
          idExterno: l.idExterno, leido: l.leido, nombre: l.nombre, anio: l.anio, region: l.region,
          puntos: l.puntos, escala: 100, url: l.url, titulo: l.titulo, fecha: l.fecha, autor: AUTOR, medio: MEDIO,
        };
        const e = emparejarResena(emp, nombres, r);
        if (e.vinoId) conVino++;
        lote.push({ r, e });
        ctx.log.debug(`${l.leido} → ${e.vinoId ? `vino ${e.vinoId} (${e.motivo}, ${e.productor ?? "sin productor"})` : e.motivo}`);
        if (!guardado) ctx.salida.push({ resena: r, emparejamiento: e });
      }
    }
    if (guardado) await guardado.guardar(lote);
    else for (const { e } of lote) if (e.vinoId) ctx.contadores.nuevos++;
    ctx.log.info(`Página ${pagina}/${totalPaginas}: ${posts.length} artículos`);
    if (ctx.limite != null && leidas >= ctx.limite) break;
  }
  if (totalPaginas > MAX_PAGINAS) ctx.marcarParcial(`más de ${MAX_PAGINAS} páginas de artículos`, { esperado: true });
  ctx.log.info(`Resumen: ${articulos} artículos, ${leidas} reseñas, ${conVino} con vino del catálogo, ${leidas - conVino} pendientes` +
    (guardado ? ` (${guardado.resumen.nuevas} nuevas)` : " (dry-run)"));
}
