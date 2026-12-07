// Premios Zarcillo (Zarcillo International Wine Awards, Castilla y León): ganadores por edición.
// La web (premioszarcillo.com) enlaza un PDF por edición y medalla: Gran Zarcillo de Oro, Zarcillo de
// Oro y Zarcillo de Plata. Desde 2018 los PDF son tablas (marca, añada, bodega, grupo, D.O. y, hasta
// 2021, país); los de 2013 y 2015 son escaneos o fichas sin estructura y no se leen.
// Solo hechos: vino, añada, bodega, categoría, D.O. y medalla.
import * as cheerio from "cheerio";
import type { TrozoPdf } from "../../lib/pdf.ts";
import type { Medalla, PremioLeido } from "../../lib/premios.ts";
import { limpiarEspacios, quitarTildes, slugify } from "../../lib/texto.ts";

export const BASE = "https://www.premioszarcillo.com";
/** Páginas con los PDF de ganadores: oro y plata por un lado, Gran Zarcillo de Oro por otro. */
export const PAGINAS = [`${BASE}/gran-zarcillo-de-oro/`, `${BASE}/zarcillo-oro-plata/`];
/** Primera edición con los PDF en tablas legibles. */
export const PRIMERA_EDICION = 2018;

export const DISTINCIONES: Record<Medalla, string> = {
  gran_oro: "Gran Zarcillo de Oro",
  oro: "Zarcillo de Oro",
  plata: "Zarcillo de Plata",
  bronce: "Zarcillo de Bronce",
};

export interface PdfZarcillo {
  url: string;
  edicion: number;
  medalla: Medalla;
}

/** Medalla por el nombre del fichero («Premiados-Gran-Zarcillo-Oro-2023_ES.pdf», «ZARCILLO-DE-PLATA.pdf»). */
export function medallaDeFichero(nombre: string): Medalla | null {
  const t = quitarTildes(nombre).toLowerCase();
  if (/gran\W+zarcillo/.test(t)) return "gran_oro";
  if (/zarcillo\W+(de\W+)?oro/.test(t)) return "oro";
  if (/zarcillo\W+(de\W+)?plata/.test(t)) return "plata";
  return null;
}

/**
 * PDF de ganadores de una página. Edición: el año del nombre del fichero; si no lo lleva (los de la
 * última edición), «Edición AAAA» de su tarjeta; si tampoco, el año de subida (/uploads/AAAA/).
 */
export function enlacesPdf(html: string, base = BASE): PdfZarcillo[] {
  const $ = cheerio.load(html);
  const out: PdfZarcillo[] = [];
  $("a[href$='.pdf'], a[href$='.PDF']").each((_, a) => {
    const href = $(a).attr("href")!;
    const url = new URL(href, base).href;
    const fichero = decodeURIComponent(url.split("/").pop()!);
    const medalla = medallaDeFichero(fichero);
    if (!medalla) return;
    let edicion = Number(fichero.match(/(?:^|\D)(20\d\d)(?:\D|$)/)?.[1] ?? NaN);
    if (!edicion) {
      // La tarjeta: el antepasado más cercano con texto «Edición AAAA».
      for (const el of $(a).parents().toArray()) {
        // Sin pasar de la tarjeta (oro y plata de una edición): más arriba ya hay otras ediciones.
        if ($(el).find("a[href$='.pdf']").length > 2) break;
        const m = limpiarEspacios($(el).text()).match(/Edici[oó]n\s+(20\d\s?\d)/i);
        if (m) {
          edicion = Number(m[1]!.replace(/\s/g, ""));
          break;
        }
      }
    }
    if (!edicion) edicion = Number(url.match(/\/uploads\/(20\d\d)\//)?.[1] ?? NaN);
    if (!edicion) return;
    if (!out.some((p) => p.url === url)) out.push({ url, edicion, medalla });
  });
  return out;
}

// ---------------------------------------------------------------------------------------------
// Tablas
// ---------------------------------------------------------------------------------------------

export type Columna = "marca" | "bodega" | "grupo" | "anada" | "origen" | "pais";

export interface FilaZarcillo {
  marca: string;
  anio: number | null;
  bodega: string;
  grupo: string | null;
  origen: string | null;
  pais: string | null;
}

function columnaDeCabecera(texto: string): Columna | null {
  const t = quitarTildes(limpiarEspacios(texto)).toLowerCase();
  if (/^marca\b/.test(t)) return "marca";
  if (/^bodega$/.test(t)) return "bodega";
  if (/^grupo/.test(t)) return "grupo";
  if (/^anada$/.test(t)) return "anada";
  if (/^(origen|d\.?\s?o\.?|dop|dop, igp o equivalente)$/.test(t)) return "origen";
  if (/^pais$/.test(t)) return "pais";
  return null;
}

interface Cabecera {
  y: number;
  columnas: { col: Columna; centro: number }[];
}

const centro = (t: TrozoPdf) => t.x + t.ancho / 2;

/** La fila de cabecera de una página (la que tiene más columnas, con marca y añada). */
export function cabeceraDe(trozos: TrozoPdf[]): Cabecera | null {
  const candidatos = trozos.filter((t) => columnaDeCabecera(t.texto));
  let mejor: Cabecera | null = null;
  for (const c of candidatos) {
    const fila = candidatos.filter((o) => Math.abs(o.y - c.y) <= 2);
    const columnas = new Map<Columna, number>();
    for (const o of fila) {
      const col = columnaDeCabecera(o.texto)!;
      if (!columnas.has(col)) columnas.set(col, centro(o));
    }
    if (!columnas.has("marca") || !columnas.has("anada") || columnas.size < 4) continue;
    if (!mejor || columnas.size > mejor.columnas.length) {
      mejor = { y: Math.max(...fila.map((o) => o.y)), columnas: [...columnas].map(([col, x]) => ({ col, centro: x })) };
    }
  }
  return mejor;
}

const ANADA = /^(\d{4}|S\/?A|N\/?V)$/i;
/** Primer trozo del nombre de un grupo («3 VINOS TINTOS», «Vinos de licor», «6 Licor»). */
const INICIO_GRUPO_EN = /(?<=^|[\s-])(\d\s|vinos?\b|tintos\b|blancos\b|rosados\b|espumos|licor\b|aguja\b|variedades\b|otros\b)/i;

/**
 * Junta los trozos seguidos de una misma línea (algunos PDF dan cada palabra por separado, y con el
 * texto justificado): así una celda de varias palabras cuenta entera para elegir columna, y no por
 * palabras sueltas. Nunca junta a través del comienzo de una columna alineada a la izquierda (una x
 * donde empiezan muchos trozos): la segunda línea de una bodega puede caer pegada a la D.O.
 */
export function juntarPalabras(trozos: TrozoPdf[]): TrozoPdf[] {
  const veces = new Map<number, number>();
  for (const t of trozos) veces.set(Math.round(t.x), (veces.get(Math.round(t.x)) ?? 0) + 1);
  const comienzos = [...veces].filter(([, n]) => n >= 5).map(([x]) => x);
  const esComienzo = (x: number) => comienzos.some((c) => Math.abs(c - x) <= 1.5);
  const lineas = new Map<string, TrozoPdf[]>();
  for (const t of trozos) {
    const k = `${Math.round(t.y * 2) / 2}|${Math.round(t.alto * 10)}`;
    if (!lineas.has(k)) lineas.set(k, []);
    lineas.get(k)!.push(t);
  }
  const out: TrozoPdf[] = [];
  for (const linea of lineas.values()) {
    linea.sort((a, b) => a.x - b.x);
    const juntos: TrozoPdf[] = [];
    for (const t of linea) {
      const previo = juntos.at(-1);
      const hueco = previo ? t.x - (previo.x + previo.ancho) : Infinity;
      const seguido = hueco > -1 && hueco < 1.6 * t.alto && !esComienzo(t.x);
      if (previo && seguido && !ANADA.test(t.texto.trim()) && !ANADA.test(previo.texto.trim())) {
        juntos[juntos.length - 1] = { ...previo, ancho: t.x + t.ancho - previo.x, texto: `${previo.texto} ${t.texto}` };
      } else {
        juntos.push({ ...t });
      }
    }
    out.push(...juntos);
  }
  return out;
}

/** Una D.O. con texto delante: «… S.L. DO RUEDA». */
const PREFIJO_DO_DENTRO = /^(.+?)\s+((?:DO|DOP|DOCa|DOQ|D\.O\.(?:Ca\.?)?|VT|IGP|VC|VP|PGI|DOC)\s.+)$/;

/** De arriba abajo y, en cada línea, de izquierda a derecha. */
function ordenar(ts: TrozoPdf[] | undefined): TrozoPdf[] {
  return [...(ts ?? [])].sort((a, b) => (Math.abs(a.y - b.y) > 1 ? b.y - a.y : a.x - b.x));
}

function texto(ts: TrozoPdf[] | undefined): string {
  return limpiarEspacios(ordenar(ts).map((t) => t.texto).join(" "));
}

/**
 * Filas de una página con tabla. Cada vino tiene una sola añada: las añadas son las anclas de las
 * filas, y cada trozo de texto va a la fila de la añada más cercana en altura (las celdas pueden
 * ocupar varias líneas) y a la columna de cabecera más cercana a su centro (hay columnas alineadas
 * a la izquierda y otras centradas). Algunos PDF llevan dos capas de texto de distinto cuerpo
 * (una tabla encima de otra): cada trozo solo se junta con añadas de su mismo cuerpo.
 */
export function filasDePagina(trozos: TrozoPdf[], cab: Cabecera): FilaZarcillo[] {
  const otras = cab.columnas.filter((c) => c.col !== "anada");
  const columnaMasCercana = (t: TrozoPdf, cols: typeof cab.columnas) =>
    cols.reduce((a, b) => (Math.abs(centro(t) - a.centro) <= Math.abs(centro(t) - b.centro) ? a : b)).col;
  const cuerpo = cab.y - 1;
  const debajo = juntarPalabras(trozos.filter((t) => t.y < cuerpo && !columnaDeCabecera(t.texto)));
  const anclas = debajo.filter((t) => ANADA.test(t.texto.trim()) && columnaMasCercana(t, cab.columnas) === "anada");
  const celdas = anclas.map(() => new Map<Columna, TrozoPdf[]>());
  for (const t of debajo) {
    if (anclas.includes(t)) continue;
    let mejor = -1;
    let dist = Infinity;
    anclas.forEach((a, i) => {
      if (Math.abs(a.alto - t.alto) > 0.3) return;
      const d = Math.abs(a.y - t.y);
      if (d < dist) [mejor, dist] = [i, d];
    });
    if (mejor < 0 || dist > Math.max(1.8 * t.alto, 6)) continue;
    const col = columnaMasCercana(t, otras);
    const m = celdas[mejor]!;
    if (!m.has(col)) m.set(col, []);
    m.get(col)!.push(t);
  }
  const filas: FilaZarcillo[] = [];
  anclas.forEach((a, i) => {
    const m = celdas[i]!;
    // Palabras de una marca larga que caen bajo la columna del grupo («2015ER CHARDONNAY SPÄTLESE»):
    // todo lo que va antes del nombre del grupo vuelve a la marca, en su sitio.
    const grupo: TrozoPdf[] = [];
    const sobrantes: TrozoPdf[] = [];
    let visto = false;
    for (const t of ordenar(m.get("grupo"))) {
      const g = visto ? null : t.texto.match(INICIO_GRUPO_EN);
      if (visto || (g && g.index === 0)) {
        visto = true;
        grupo.push(t);
      } else if (g) {
        visto = true;
        sobrantes.push({ ...t, texto: t.texto.slice(0, g.index) });
        grupo.push({ ...t, texto: t.texto.slice(g.index) });
      } else {
        sobrantes.push(t);
      }
    }
    if (!visto) grupo.push(...sobrantes.splice(0));
    const marca = texto([...(m.get("marca") ?? []), ...sobrantes]).replace(/(\s+-)+$/, "").replace(/\s+-\s+-?/g, " - ");
    // La última línea de una bodega larga puede caer delante de la D.O. («COOP. VINO DE TORO/ DO TORO»).
    let origen = texto(m.get("origen"));
    let bodega = texto(m.get("bodega"));
    const pegado = origen.match(PREFIJO_DO_DENTRO);
    if (pegado) {
      bodega = limpiarEspacios(`${bodega} ${pegado[1]}`);
      origen = pegado[2]!;
    }
    if (!marca || !bodega) return;
    const anada = a.texto.trim();
    filas.push({
      marca,
      anio: /^\d{4}$/.test(anada) ? Number(anada) : null,
      bodega,
      grupo: texto(grupo).replace(/^-\s*/, "") || null,
      origen: origen || null,
      pais: texto(m.get("pais")) || null,
    });
  });
  return filas;
}

/** Filas de todo un PDF (sin repetir: hay PDF con la tabla duplicada en dos capas). Una página sin
 *  cabecera usa la de la anterior. */
export function filasDePdf(paginas: TrozoPdf[][]): FilaZarcillo[] {
  const out: FilaZarcillo[] = [];
  const vistas = new Set<string>();
  let cab: Cabecera | null = null;
  for (const trozos of paginas) {
    const propia = cabeceraDe(trozos);
    if (propia) cab = propia;
    if (!cab) continue;
    const efectiva = propia ?? { ...cab, y: Infinity };
    for (const f of filasDePagina(trozos, efectiva)) {
      const k = claveFila(f);
      if (vistas.has(k)) continue;
      vistas.add(k);
      out.push(f);
    }
  }
  return out;
}

export function claveFila(f: Pick<FilaZarcillo, "marca" | "anio" | "bodega">): string {
  return `${slugify(f.bodega)}|${slugify(nombreZarcillo(f))}|${f.anio ?? "sa"}`;
}

// ---------------------------------------------------------------------------------------------
// Normalización
// ---------------------------------------------------------------------------------------------

export function tipoZarcillo(grupo: string | null): PremioLeido["tipo"] {
  const g = quitarTildes(grupo ?? "").toLowerCase();
  if (/espum/.test(g)) return "espumoso";
  if (/rosad/.test(g)) return "rosado";
  if (/tint/.test(g)) return "tinto";
  if (/licor|generos/.test(g)) return "generoso";
  if (/dulce/.test(g)) return "dulce";
  if (/blanc/.test(g)) return "blanco";
  return null; // aguja, variedades aromáticas
}

/** Países de la columna «País» (2018, 2021). */
const PAIS_TEXTO: Record<string, string> = {
  espana: "ES", portugal: "PT", alemania: "DE", francia: "FR", italia: "IT", argentina: "AR", chile: "CL",
  austria: "AT", grecia: "GR", hungria: "HU", "estados unidos": "US", mexico: "MX", uruguay: "UY",
  "republica checa": "CZ", eslovenia: "SI", rumania: "RO", moldavia: "MD", georgia: "GE", suiza: "CH",
};

/** Sin columna de país (2023, 2025): por la D.O. o por la forma jurídica de la bodega. */
const PAIS_POR_ORIGEN: [RegExp, string][] = [
  [/\b(vinho verde|douro|porto|alentejo|alentejano|d[aã]o|d[aâ]o|bairrada|beira|set[uú]bal|tejo|lisboa|alenquer|alanquer|tr[aá]s[- ]os[- ]montes|madeira|tavora|t[aá]vora|varosa|algarve|minho|palmela|bucelas|colares|carcavelos)\b/i, "PT"],
  [/\b(pfalz|palatinado|mosel|rheinhessen|rheingau|nahe|baden|franken|w[uü]rttemberg|deutscher)\b/i, "DE"],
  [/\b(mendoza|valle de uco|salta|san juan|patagonia)\b/i, "AR"],
  [/\b(clare valley|coonawarra|coonowarra|barossa|mclaren vale|south australia|australia)\b/i, "AU"],
  [/\b(marlborough|hawke'?s bay|central otago)\b/i, "NZ"],
  [/\b(napa|sonoma|california|oregon|washington)\b/i, "US"],
  [/\b(stellenbosch|western cape|swartland|paarl)\b/i, "ZA"],
  [/\b(maule|colchagua|maipo|casablanca|valle central|aconcagua)\b/i, "CL"],
  [/\b(serra ga[uú]cha|campos de cima da serra|vale dos vinhedos|brasil)\b/i, "BR"],
  [/\b(limassol|paphos|pafos|chipre)\b/i, "CY"],
  [/\b(hrvatsk|dalmacij|istra|croacia)/i, "HR"],
  [/\b(samburesti|cotnar|t[aâ]rnave|jidve|dealu mare|murfatlar|rumania)/i, "RO"],
  [/\b(river junction|lodi)\b/i, "US"],
  [/\b(burdeos|borgo[nñ]a|bordeaux|bourgogne|champagne|languedoc|rh[oô]ne|loire|alsace|provence|aoc|aop)\b/i, "FR"],
  [/\b(toscana|piemonte|veneto|chianti|prosecco|barolo|docg|igt)\b/i, "IT"],
];
const PAIS_POR_BODEGA: [RegExp, string][] = [
  [/\b(lda|crl|ltda)\b\.?|\badega\b|\bquinta\b|\bvinhos\b/i, "PT"],
  [/\b(gmbh|weingut|winzer)\b/i, "DE"],
];

export function paisZarcillo(f: Pick<FilaZarcillo, "pais" | "origen" | "bodega">): string {
  if (f.pais) {
    const iso = PAIS_TEXTO[quitarTildes(f.pais).toLowerCase().trim()];
    if (iso) return iso;
  }
  for (const [re, iso] of PAIS_POR_ORIGEN) if (re.test(f.origen ?? "")) return iso;
  for (const [re, iso] of PAIS_POR_BODEGA) if (re.test(f.bodega)) return iso;
  return "ES";
}

const SIN_DO = /^(sin d\.?\s?o\.?|vinos? de mesa|vino de espa[nñ]a|vinos? sin (d\.?o\.?|denominaci[oó]n)|-)$/i;

/** «DO RIBERA DEL DUERO» → «RIBERA DEL DUERO»; «DO JEREZ - XÉRÈS-SHERRY» → «JEREZ»; sin D.O., null. */
export function denominacionZarcillo(origen: string | null): string | null {
  const o = limpiarEspacios(origen ?? "");
  if (!o || SIN_DO.test(o)) return null;
  let d = o.replace(/^(D\.?\s?O\.?\s?Ca\.?|D\.?\s?O\.?\s?P\.?|D\.?\s?O\.?\s?Q\.?|D\.?\s?O\.?|DOCa|DOP|DOQ|DOC|IGP|PGI|VT|V\.T\.|VC|VP|Vino de la Tierra(?: de)?|Vino de Pago|Vinos de Pago)\s+/i, "");
  d = d.replace(/\s*[-/]\s*X[EÉ]R[EÈ]S.*$/i, "").trim();
  return d || null;
}

const MEDALLA_SLUG: Record<Medalla, string> = { gran_oro: "gran-oro", oro: "oro", plata: "plata", bronce: "bronce" };

/** Nombre del vino: la marca sin la añada repetida al final («ARCUM ROBLE 2020» → «ARCUM ROBLE»). */
export function nombreZarcillo(f: Pick<FilaZarcillo, "marca" | "anio">): string {
  let n = limpiarEspacios(f.marca).replace(/\s*-\s*$/, "");
  if (f.anio) n = n.replace(new RegExp(`\\s+${f.anio}$`), "");
  return n;
}

export function premioZarcillo(f: FilaZarcillo, pdf: PdfZarcillo): PremioLeido {
  const pais = paisZarcillo(f);
  const denominacion = denominacionZarcillo(f.origen);
  return {
    // Estable entre ejecuciones y sin la medalla: un vino con Gran Zarcillo de Oro sale también en
    // la lista de oros, y se guarda una sola vez (con la más alta).
    idExterno: `${pdf.edicion}-${claveFila(f)}`,
    url: pdf.url,
    nombre: nombreZarcillo(f),
    anio: f.anio && f.anio >= 1900 && f.anio <= pdf.edicion ? f.anio : null,
    edicion: pdf.edicion,
    medalla: pdf.medalla,
    puntos: null,
    distincion: DISTINCIONES[pdf.medalla],
    mencion: null,
    productor: f.bodega,
    // Las D.O. del catálogo son españolas: fuera de España, la D.O. va como región de la bodega.
    denominacion: pais === "ES" ? denominacion : null,
    tipo: tipoZarcillo(f.grupo),
    pais,
    region: pais === "ES" ? null : denominacion,
    crudo: { ...f, medalla: MEDALLA_SLUG[pdf.medalla], pdf: pdf.url },
  };
}
