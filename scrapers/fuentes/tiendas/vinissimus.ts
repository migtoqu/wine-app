// Vinissimus (plataforma propia, Next.js): cada tarjeta del listado ya trae nombre con la añada,
// bodega, región («Ribera del Duero (España)»), uvas, precio y si hay stock. Con eso basta: no se
// piden fichas. Se recorren los listados por tipo de vino (`/es/vinos/tinto/`…), que no traen el
// color en la tarjeta, y la D.O. sale de la región de cada tarjeta. Paginación con `?cursor=N`
// (N = productos ya vistos, 36 por página). Las opiniones, puntos y textos no se leen.
import * as cheerio from "cheerio";
import { claveTexto, textoONull } from "../../lib/texto.ts";
import type { CategoriaTienda, FichaTienda, ListadoTienda } from "./tipos.ts";

/** Productos por página del listado (el `cursor` avanza de 36 en 36). */
export const POR_PAGINA_VINISSIMUS = 36;

/**
 * Región de Vinissimus → slug de `denominaciones`. Clave: `claveTexto` del nombre visible o del
 * slug de su URL `/es/region/espana/<slug>/` (sitemap del 2026-12-09). Solo D.O. que existen en
 * el catálogo; una región española que no está aquí («Corpinnat») se descarta.
 */
const REGIONES: Record<string, string> = {
  "3 riberas": "3-riberas",
  "abadia retuerta": "abadia-retuerta",
  alella: "alella",
  alicante: "alicante",
  almansa: "almansa",
  "arabako txakolina": "arabako-txakolina",
  arlanza: "arlanza",
  arribes: "arribes",
  "bajo aragon": "bajo-aragon",
  bierzo: "bierzo",
  binissalem: "binissalem",
  "bizkaiko txakolina": "bizkaiko-txakolina",
  bullas: "bullas",
  cadiz: "cadiz",
  calatayud: "calatayud",
  "campo de borja": "campo-de-borja",
  carinena: "carinena",
  castilla: "castilla",
  "castilla y leon": "castilla-y-leon",
  catalunya: "cataluna",
  cataluna: "cataluna",
  cebreros: "cebreros",
  cigales: "cigales",
  "conca de barbera": "conca-de-barbera",
  "condado de huelva": "condado-de-huelva",
  "costers del segre": "costers-del-segre",
  cava: "cava",
  "do cava": "cava",
  "dominio de valdepusa": "dominio-de-valdepusa",
  "el terrerazo": "el-terrerazo",
  emporda: "emporda",
  extremadura: "extremadura",
  formentera: "formentera",
  "getariako txakolina": "getariako-txakolina",
  "illa de menorca": "isla-de-menorca",
  "isla de menorca": "isla-de-menorca",
  "islas canarias": "islas-canarias",
  "jerez manzanilla": "jerez-xeres-sherry",
  "jerez xeres sherry": "jerez-xeres-sherry",
  jerez: "jerez-xeres-sherry",
  jumilla: "jumilla",
  "la mancha": "la-mancha",
  malaga: "malaga",
  mallorca: "mallorca",
  manchuela: "manchuela",
  mentrida: "mentrida",
  monterrei: "monterrei",
  "montilla moriles": "montilla-moriles",
  montsant: "montsant",
  navarra: "navarra",
  "pago ayles": "ayles",
  ayles: "ayles",
  "pago campo de la guardia": "campo-de-la-guardia",
  "campo de la guardia": "campo-de-la-guardia",
  "pago finca rio negro": "rio-negro",
  "finca rio negro": "rio-negro",
  penedes: "penedes",
  "pla de bages": "pla-de-bages",
  "pla i llevant": "pla-i-llevant",
  priorat: "priorat",
  "rias baixas": "rias-baixas",
  "ribeira sacra": "ribeira-sacra",
  ribeiro: "ribeiro",
  "ribera del duero": "ribera-del-duero",
  "ribera del guadiana": "ribera-del-guadiana",
  "ribera del jiloca": "ribera-del-jiloca",
  "ribera del jucar": "ribera-del-jucar",
  rioja: "rioja",
  rueda: "rueda",
  "sierra de salamanca": "sierra-de-salamanca",
  "sierra norte de sevilla": "sierra-norte-de-sevilla",
  "sierras de malaga": "sierras-de-malaga",
  somontano: "somontano",
  tarragona: "tarragona",
  "terra alta": "terra-alta",
  "tierra de leon": "leon",
  leon: "leon",
  "tierra del vino de zamora": "tierra-del-vino-de-zamora",
  toro: "toro",
  "utiel requena": "utiel-requena",
  valdejalon: "valdejalon",
  valdeorras: "valdeorras",
  valdepenas: "valdepenas",
  valencia: "valencia",
  vallegarcia: "vallegarcia",
  "valles de sadacia": "valles-de-sadacia",
  "vino de la tierra murcia": "murcia",
  murcia: "murcia",
  "vinos de madrid": "vinos-de-madrid",
  yecla: "yecla",
};

/**
 * Otras D.O. e IGP del catálogo que traen las tiendas con la D.O. en cada producto (Vinatis: «DO
 * Valle de la Orotava»). La clave es el slug con espacios.
 */
const OTRAS = [
  "abona", "barbanza-e-iria", "betanzos", "castello", "chozas-carrascal", "cordoba", "costa-de-cantabria",
  "dehesa-del-carrizal", "el-hierro", "finca-elez", "gran-canaria", "granada", "guijoso", "ibiza",
  "illes-balears", "la-gomera", "la-palma", "lanzarote", "liebana", "los-balagueses",
  "manzanilla-sanlucar-de-barrameda", "mondejar", "pago-de-arinzano", "pago-de-otazu", "prado-de-irache",
  "ribeiras-do-morrazo", "ribera-del-gallego-cinco-villas", "ribera-del-queiles", "serra-de-tramuntana-costa-nord",
  "tacoronte-acentejo", "ucles", "valle-de-guimar", "valle-de-la-orotava", "valle-del-cinca",
  "valle-del-mino-ourense", "valles-de-benavente", "valtiendas", "ycoden-daute-isora",
];
for (const slug of OTRAS) REGIONES[slug.replace(/-/g, " ")] ??= slug;

/** Slugs de `denominaciones` que puede traer Vinissimus (todos deben existir en el catálogo). */
export const DENOMINACIONES_VINISSIMUS: readonly string[] = [...new Set(Object.values(REGIONES))];

/**
 * «DO Ribera del Duero», «DOCa Rioja», «Vino de la Tierra de Castilla y León» → D.O. del
 * catálogo; `fuera` si nombra una que no está («DO Corpinnat», «AOC Bordeaux»); null si no dice
 * nada. Para tiendas que dan la D.O. de cada producto en un listado general (Vinatis «España»).
 */
export function denominacionPorNombre(texto: string | null): { slug: string; nombre: string } | "fuera" | null {
  if (!texto) return null;
  const clave = claveTexto(texto);
  if (!clave) return null;
  // «DO Vino de la Tierra de Castilla y León» (Vinatis): puede haber más de un prefijo.
  let sin = clave;
  for (let antes = ""; antes !== sin; ) {
    antes = sin;
    sin = sin.replace(/^(?:d ?o ?ca|d ?o ?q|d ?o ?p|d ?o|v ?t|i ?g ?p|vdt|v ?p|vino de la tierra(?: de)?|vino de pago)\s+/, "");
  }
  const slug = REGIONES[clave] ?? REGIONES[sin];
  return slug ? { slug, nombre: texto.trim() } : "fuera";
}

/**
 * «Ribera del Duero (España)» → D.O. del catálogo; slug vacío si es un vino español sin D.O.
 * («Sin indicación geográfica (España)»); `fuera` si es de otro país o una región española que no
 * es D.O. del catálogo («Corpinnat»); null si la tarjeta no dice nada.
 */
export function denominacionVinissimus(region: string | null): { slug: string; nombre: string } | "fuera" | null {
  if (!region) return null;
  const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(region.trim());
  const nombre = (m ? m[1]! : region).trim();
  const pais = m ? claveTexto(m[2]!) : null;
  if (pais && pais !== "espana") return "fuera";
  const clave = claveTexto(nombre);
  const slug = REGIONES[clave];
  if (slug) return { slug, nombre };
  // Vino español sin D.O. («Sin indicación geográfica», «Vino de España», «Vino de mesa»): se
  // empareja con el vino del catálogo, pero no se le asigna D.O. (slug vacío).
  if (/^(sin indicacion geografica|vino de espana|vino de mesa|vino)$/.test(clave)) return { slug: "", nombre };
  return "fuera";
}

/** «24,21 €» / «1.024,50 €» → 24.21 / 1024.5. */
export function precioVinissimus(texto: string | null | undefined): number | null {
  const m = texto?.replace(/\s/g, "").match(/(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/);
  if (!m) return null;
  const n = Number(`${m[1]!.replace(/\./g, "")}.${m[2]}`);
  return n > 0 ? n : null;
}

export function parsearListadoVinissimus(html: string, base: string, categoria: CategoriaTienda): ListadoTienda {
  const $ = cheerio.load(html);
  const fichas: FichaTienda[] = [];
  $(".product-list-item").each((_, el) => {
    const card = $(el);
    const enlace = card.find(".details a[href*='/vino/']").first();
    const href = enlace.attr("href");
    const nombre = textoONull(card.find(".details h2").first().text()) ?? textoONull(enlace.attr("title") ?? null);
    if (!href || !nombre) return;
    let url: string;
    try {
      const u = new URL(href, base);
      if (u.origin !== new URL(base).origin) return;
      u.search = "";
      u.hash = "";
      url = u.href;
    } catch {
      return;
    }
    if (fichas.some((f) => f.url === url)) return;
    // Precio de una botella suelta: el rebajado (`.dto`) si lo hay; nunca el tachado (`.old`) ni
    // los de otras añadas y formatos (`.secondary-price`).
    const precio = precioVinissimus(card.find(".pprice .dto").first().text()) ?? precioVinissimus(card.find("p.price:not(.old)").first().text());
    // Con stock: aviso de envío y botón de añadir activo. Si no, agotado (o «avísame»).
    const boton = card.find(".add-to-cart-btn").first();
    const disponible = card.find(".stock-info-message").length > 0 && boton.length > 0 && boton.attr("disabled") == null;
    const anios = nombre.match(/\b(19[5-9]\d|20[0-4]\d)\b/g);
    const uvas = card
      .find(".details .tags span")
      .map((_, s) => $(s).text().replace(/^\s*\/\s*/, "").trim())
      .get()
      .filter(Boolean);
    const imagen = card.find(".product-image img").first().attr("src") ?? null;
    const region = textoONull(card.find(".details .region").first().text());
    fichas.push({
      url,
      nombre,
      sku: new URL(url).pathname.replace(/^\/es\/vino\/|\/+$/g, "") || null,
      ean: null,
      precio,
      moneda: "EUR",
      disponibilidad: disponible ? "InStock" : "OutOfStock",
      imagen: imagen && /^https:\/\//.test(imagen) ? imagen : null,
      bodega: textoONull(card.find(".details .cellar-name").first().text()),
      grupo: [],
      // El color lo da el listado (`/es/vinos/tinto/`), no la tarjeta.
      tipoTexto: categoria.tipo ?? null,
      denominacionTexto: region,
      denominacion: denominacionVinissimus(region),
      uvasTexto: uvas.length ? uvas.join(", ") : null,
      anio: anios ? Number(anios[anios.length - 1]) : null,
      // La tarjeta no dice el formato del producto principal: sale del nombre («Mágnum») o, si no
      // lo dice, se queda sin formato (la oferta asume 75 cl). Los demás formatos no se leen.
      formatoMl: null,
      grado: null,
      temperaturaTexto: null,
      descripcion: "",
    });
  });
  const total = Number($(".total-count").first().text().match(/(\d[\d.]*)/)?.[1]?.replace(/\./g, ""));
  return {
    tarjetas: fichas.map((f) => ({ url: f.url, nombre: f.nombre })),
    fichas,
    maxPagina: Number.isInteger(total) && total > 0 ? Math.ceil(total / POR_PAGINA_VINISSIMUS) : null,
    total: Number.isInteger(total) && total > 0 ? total : null,
  };
}
