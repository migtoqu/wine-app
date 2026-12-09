// Auditoría de la calidad del dato: lo que contradice a otra parte del catálogo. No corrige nada:
// informa para revisar contra la fuente original (la web de la bodega, el consejo regulador).
//
// - Marca de otra bodega: «Protos Verdejo» colgado de una bodega que no es Protos (tiendas
//   multimarca, webs de grupo). Mismo detector que el crawler de webs (IndiceMarcas).
// - D.O. incompatible con el tipo: D.O. Cava en un tinto, D.O. Jerez en un tinto de mesa.
// - Mismo vino en varias bodegas: el nombre completo repetido en bodegas distintas (catálogos de
//   grupo copiados en cada web).
import { claveTexto } from "../lib/texto.ts";
import { TIPOS_DE_DO } from "../fuentes/webs-bodegas/denominacion.ts";
import { IndiceMarcas } from "../fuentes/webs-bodegas/marcas-ajenas.ts";

export interface DatosAuditoria {
  /** pais: ISO-2 («ES»); el catálogo extranjero (premios) no se audita: no comparte marcas con el español. */
  bodegas: { id: string; nombre: string; municipio: string | null; pais?: string | null }[];
  vinos: { id: string; nombre: string; bodegaId: string; tipo: string; denominacion: string | null; fuente: string | null }[];
  /** Nombres de D.O. y variedades: palabras que no identifican a ninguna bodega. */
  comunes: string[];
}

export interface Hallazgo {
  tipo: "marca_ajena" | "do_incompatible_tipo" | "duplicado_entre_bodegas";
  vinoId: string;
  vino: string;
  bodega: string;
  detalle: string;
}

/** Nombres que se repiten sin ser el mismo vino («Crianza», «Tinto Roble»): no son duplicados. */
const NOMBRE_GENERICO = /^(?:(?:vino|vi|tinto|blanco|rosado|rose|clarete|joven|roble|crianza|reserva|gran|seleccion|barrica|verdejo|tempranillo|garnacha|albarino|godello|brut|nature|cava|dulce|semidulce|seco|\d+|meses|de|del|la|el)\s*)+$/;

export function auditar(d: DatosAuditoria): Hallazgo[] {
  const espanolas = d.bodegas.filter((b) => !b.pais || b.pais === "ES");
  const bodega = new Map(espanolas.map((b) => [b.id, b]));
  const vinos = d.vinos.filter((v) => bodega.has(v.bodegaId));
  const municipios = espanolas.map((b) => b.municipio).filter((m): m is string => !!m);
  const comunes = new Set([...municipios, ...d.comunes].flatMap((c) => claveTexto(c).split(" ")));
  const indice = new IndiceMarcas(
    espanolas.map((b) => ({ id: b.id, nombre: b.nombre })),
    [...municipios, ...d.comunes],
    vinos.map((v) => ({ nombre: v.nombre, bodegaId: v.bodegaId })),
  );
  const out: Hallazgo[] = [];
  for (const v of vinos) {
    const b = bodega.get(v.bodegaId);
    if (!b) continue;
    const otra = indice.ajena(v.nombre, { id: b.id, nombre: b.nombre });
    if (otra) out.push({ tipo: "marca_ajena", vinoId: v.id, vino: v.nombre, bodega: b.nombre, detalle: `lleva la marca de «${otra.nombre}» (fuente ${v.fuente ?? "?"})` });
    const permitidos = v.denominacion ? TIPOS_DE_DO[v.denominacion] : undefined;
    if (permitidos && !permitidos.includes(v.tipo)) {
      out.push({ tipo: "do_incompatible_tipo", vinoId: v.id, vino: v.nombre, bodega: b.nombre, detalle: `${v.tipo} con D.O. ${v.denominacion}` });
    }
  }
  const porNombre = new Map<string, typeof d.vinos>();
  for (const v of vinos) {
    const k = claveTexto(v.nombre);
    // «Chardonnay», «Garnacha Blanca», «Tinto Maceración Carbónica»: sin una palabra propia no es una marca.
    if (k.length < 8 || NOMBRE_GENERICO.test(k) || k.split(" ").every((p) => comunes.has(p) || NOMBRE_GENERICO.test(p) || p.length < 4)) continue;
    porNombre.set(k, [...(porNombre.get(k) ?? []), v]);
  }
  for (const grupo of porNombre.values()) {
    const bodegas = new Set(grupo.map((v) => v.bodegaId));
    // En más de tres bodegas es un nombre de estilo («Blanco Fermentado en Barrica»), no un vino copiado.
    if (bodegas.size < 2 || bodegas.size > 3) continue;
    const nombres = [...bodegas].map((id) => bodega.get(id)?.nombre ?? id);
    for (const v of grupo) {
      out.push({ tipo: "duplicado_entre_bodegas", vinoId: v.id, vino: v.nombre, bodega: bodega.get(v.bodegaId)?.nombre ?? v.bodegaId, detalle: `también en: ${nombres.filter((n) => n !== bodega.get(v.bodegaId)?.nombre).join(", ")} (fuente ${v.fuente ?? "?"})` });
    }
  }
  return out;
}

const TITULOS: Record<Hallazgo["tipo"], string> = {
  marca_ajena: "Vinos con la marca de otra bodega",
  do_incompatible_tipo: "D.O. incompatible con el tipo de vino",
  duplicado_entre_bodegas: "Mismo vino en varias bodegas",
};

export function informe(h: Hallazgo[], maxPorTipo = 300): string {
  if (h.length === 0) return "";
  const partes = ["Auditoría automática del catálogo: cada línea es un dato que contradice a otro. Revisar contra la web de la bodega o el consejo regulador antes de corregir.", ""];
  for (const tipo of Object.keys(TITULOS) as Hallazgo["tipo"][]) {
    const lista = h.filter((x) => x.tipo === tipo).sort((a, b) => a.bodega.localeCompare(b.bodega, "es") || a.vino.localeCompare(b.vino, "es"));
    if (lista.length === 0) continue;
    partes.push(`## ${TITULOS[tipo]} (${lista.length})`, "");
    for (const x of lista.slice(0, maxPorTipo)) partes.push(`- **${x.vino}** · ${x.bodega}: ${x.detalle}`);
    if (lista.length > maxPorTipo) partes.push(`- … y ${lista.length - maxPorTipo} más (ver el JSON del artefacto)`);
    partes.push("");
  }
  return partes.join("\n");
}
