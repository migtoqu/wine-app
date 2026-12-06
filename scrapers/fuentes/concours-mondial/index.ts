// Concours Mondial de Bruxelles: medallas por edición, de España y de los grandes países productores.
// 1. Recorre el listado /es/resultados/<edición>?search[country]=<país>&search[color]=<color>
//    siguiendo rel="next", un color tras otro: la tarjeta no dice el color y el filtro sí.
//    El listado va ordenado por medalla; fuera de España solo interesan las Grandes Medallas de Oro,
//    así que se deja de leer en la primera tarjeta que no lo es.
// 2. Empareja cada tarjeta con un vino del catálogo (bodega por productor + nombre del vino); si la
//    bodega es inequívoca y el vino no está, lo crea (lib/premios.ts). Una Gran Medalla de Oro crea
//    también la bodega si no hay ninguna parecida del mismo país.
// 3. Guarda el premio (medalla, distinción y trofeo, añada, edición y enlace) y su registro.
// Solo el listado: nunca las fichas (notas de cata) ni las imágenes. Crawl-delay de 10 s.
import type { Contexto } from "../../lib/ejecucion.ts";
import { ClienteHttp } from "../../lib/http.ts";
import {
  EmparejadorPremios, GuardadoPremios, premioDestacado, separarAnada, tipoDeNombre, type PremioLeido, type ResultadoPremio,
} from "../../lib/premios.ts";
import { catalogoDeBd, catalogoDeJson } from "../../lib/premios-catalogo.ts";
import { PAISES, paisesDe } from "../../lib/paises.ts";
import { LimitadorPorHost } from "../../lib/rate-limit.ts";
import { COLORES, parsearListado, urlListado, type ColorCmb, type TarjetaCmb } from "./parsear.ts";

export const SLUG_FUENTE = "concours-mondial-bruxelles";
export const SLUG_CERTAMEN = "concours-mondial-bruxelles";

/** Primera edición con resultados publicados en results.concoursmondial.com. */
export const PRIMERA_EDICION = 2019;
/** Tope de páginas por edición (hoy ~37 para España). */
const MAX_PAGINAS = 120;

/** `--ediciones 2019-2026` o `2025,2026`; por defecto, la del año y la anterior (las que cambian). */
export function edicionesDe(opcion: string | undefined, hoy = new Date()): number[] {
  const actual = hoy.getUTCFullYear();
  if (!opcion) return [actual - 1, actual];
  if (opcion === "todas") opcion = `${PRIMERA_EDICION}-${actual}`;
  const out = new Set<number>();
  for (const parte of opcion.split(",")) {
    const m = parte.trim().match(/^(\d{4})(?:-(\d{4}))?$/);
    if (!m) throw new Error(`--ediciones: «${parte}» no es un año ni un rango (2019-2026)`);
    const [a, b] = [Number(m[1]), Number(m[2] ?? m[1])];
    for (let y = Math.min(a, b); y <= Math.max(a, b); y++) out.add(y);
  }
  return [...out].sort();
}

/**
 * Tipo del premio: espumoso o generoso por el nombre o la categoría; si no, el color del filtro
 * por el que se llegó a la tarjeta; sin color, lo que diga el nombre.
 */
export function tipoPremio(nombre: string, categoria: string | null, color?: ColorCmb): PremioLeido["tipo"] {
  const t = tipoDeNombre(nombre, categoria);
  if (t === "espumoso" || t === "generoso") return t;
  return color ? COLORES[color] : t;
}

export function premioDeTarjeta(t: TarjetaCmb, edicion: number, color?: ColorCmb, pais = "ES"): PremioLeido {
  const { nombre, anio } = separarAnada(t.titulo);
  return {
    idExterno: `${edicion}-${t.id}`,
    url: t.url,
    nombre,
    anio,
    edicion,
    medalla: t.medalla,
    puntos: null,
    distincion: t.distincion || null,
    mencion: t.mencion,
    productor: t.productor,
    denominacion: t.denominacion,
    tipo: tipoPremio(nombre, t.categoria, color),
    pais,
    // Fuera de España, la región sin el país; las D.O. españolas no se asignan a vinos extranjeros.
    region: t.region,
    ...(pais === "ES" ? {} : { denominacion: null }),
    crudo: { ...t, color: color ?? null },
  };
}

export async function scraperConcoursMondial(ctx: Contexto): Promise<void> {
  // Crawl-delay: 10 en concoursmondial.com; se aplica también al subdominio de resultados.
  if (ctx.http.peticiones === 0 && ctx.http instanceof ClienteHttp) {
    ctx.http = new ClienteHttp({ log: ctx.log, limitador: new LimitadorPorHost({ minMs: 10_000, maxMs: 12_000 }) });
  }
  const ediciones = edicionesDe(ctx.opciones.ediciones);
  const paises = paisesDe(ctx.opciones.paises);
  ctx.log.info(`Ediciones: ${ediciones.join(", ")}; países: ${paises.join(", ")}`);
  await ctx.http.comprobarRobots(urlListado(ediciones[0]!, 2));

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
  const vistos = new Set<string>();
  const vinosNuevos = new Set<string>();
  const bodegasNuevas = new Set<string>();
  fuera: for (const edicion of ediciones) {
    for (const nombrePais of paises) {
      const iso = PAISES[nombrePais]!;
      const espana = iso === "ES";
      let paginas = 0;
      let enEdicion = 0;
      for (const color of Object.keys(COLORES) as ColorCmb[]) {
        let url: string | null = urlListado(edicion, 1, color, nombrePais);
        let enColor = 0;
        while (url && enColor < MAX_PAGINAS) {
          paginas++;
          enColor++;
          const listado = parsearListado((await ctx.http.get(url)).texto);
          if (listado.tarjetas.length === 0) {
            url = null;
            break;
          }
          let lote: { p: PremioLeido; r: ResultadoPremio | { estado: "descartado"; motivo: string } }[] = [];
          let finGranOro = false;
          for (const t of listado.tarjetas) {
            if (ctx.limite != null && leidos >= ctx.limite) break;
            const p = premioDeTarjeta(t, edicion, color, iso);
            // Fuera de España, solo las Grandes Medallas de Oro (van primero en el listado).
            if (!espana && !premioDestacado(p)) {
              finGranOro = true;
              break;
            }
            if (vistos.has(p.idExterno)) continue;
            vistos.add(p.idExterno);
            leidos++;
            enEdicion++;
            if (!t.medalla && !/merit/i.test(t.distincion)) ctx.log.warn(`Distinción desconocida: «${t.distincion}» (${t.url})`);
            const r = guardado ? guardado.resolver(p, emp) : emp.emparejar(p);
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
            ctx.log.debug(`${edicion} ${nombrePais} ${t.distincion}: ${t.titulo} (${t.productor ?? "?"}) → ${r.estado} (${r.motivo})`);
            // Una bodega nueva se guarda en el acto: los premios siguientes de su productor la encuentran.
            if (guardado && r.estado === "crear" && r.nuevaBodega) {
              await guardado.guardarLote(lote);
              lote = [];
            }
          }
          if (guardado && lote.length) await guardado.guardarLote(lote);
          if (ctx.limite != null && leidos >= ctx.limite) break fuera;
          url = finGranOro ? null : listado.siguiente;
        }
        if (url) ctx.marcarParcial(`Edición ${edicion}, ${nombrePais} (${color}): más de ${MAX_PAGINAS} páginas; se corta`);
      }
      if (enEdicion === 0 && espana) ctx.log.warn(`Edición ${edicion}: sin resultados de España (¿aún no publicada?)`);
      ctx.log.info(`Edición ${edicion}, ${nombrePais}: ${enEdicion} premios en ${paginas} páginas`);
    }
  }
  if (guardado) {
    ctx.log.info(`Resumen: ${leidos} premios leídos, ${guardado.resumen.emparejados} con vino del catálogo ` +
      `(${guardado.resumen.vinosCreados} vinos y ${guardado.resumen.bodegasCreadas} bodegas creados), ` +
      `${ctx.contadores.revision} a revisión, ${guardado.resumen.pendientes} pendientes (vino o bodega fuera del catálogo)`);
  } else {
    const emparejados = ctx.contadores.nuevos;
    ctx.log.info(`Resumen (dry-run): ${leidos} premios, ${emparejados} emparejados (${vinosNuevos.size} vinos y ${bodegasNuevas.size} bodegas a crear), ` +
      `${ctx.contadores.revision} a revisión, ${leidos - emparejados - ctx.contadores.revision} pendientes`)
  }
}
