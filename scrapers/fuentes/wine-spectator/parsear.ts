// Wine Spectator Top 100 (top100-list.winespectator.com): la lista anual de los 100 vinos del año
// de la revista, desde 1988. La web es una aplicación React que lleva las listas dentro de sus
// propios ficheros JavaScript: la del año en el principal y cada año anterior en un trozo
// (`wines-<año>.json` → static/js/<trozo>.<hash>.chunk.js). Se leen esos ficheros, los mismos que
// descarga cualquier visitante, y de cada vino solo los hechos: bodega, vino, añada, país, región,
// puntuación y puesto. Nunca la nota de cata (texto de la revista) ni la imagen de la etiqueta.
import { ISO_DE_PAIS } from "../../lib/paises.ts";
import { tipoDeNombre, type PremioLeido } from "../../lib/premios.ts";
import { capitalizarSiMayusculas, claveTexto, limpiarEspacios } from "../../lib/texto.ts";

export const BASE = "https://top100-list.winespectator.com/";

/** Un vino de la lista tal como viene en el JSON de la web. */
export interface VinoWs {
  id: number;
  winery_full: string;
  wine_full: string;
  vintage: number | string | null;
  color: string | null;
  country: string | null;
  region: string | null;
  score: number | null;
  price: number | null;
  top100_year: number;
  top100_rank: number;
  wine_type: string | null;
}

/** Lee un literal de cadena JS que empieza en `src[inicio]` (la comilla) y devuelve su valor. */
export function leerCadenaJs(src: string, inicio: number): { valor: string; fin: number } {
  const comilla = src[inicio];
  if (comilla !== "'" && comilla !== '"') throw new Error("leerCadenaJs: no empieza por comilla");
  let out = "";
  for (let i = inicio + 1; i < src.length; i++) {
    const c = src[i]!;
    if (c === comilla) return { valor: out, fin: i + 1 };
    if (c !== "\\") {
      out += c;
      continue;
    }
    const n = src[++i]!;
    switch (n) {
      case "n": out += "\n"; break;
      case "r": out += "\r"; break;
      case "t": out += "\t"; break;
      case "b": out += "\b"; break;
      case "f": out += "\f"; break;
      case "v": out += "\v"; break;
      case "0": out += "\0"; break;
      case "\n": break; // continuación de línea
      case "x":
        out += String.fromCharCode(parseInt(src.slice(i + 1, i + 3), 16));
        i += 2;
        break;
      case "u":
        if (src[i + 1] === "{") {
          const cierre = src.indexOf("}", i);
          out += String.fromCodePoint(parseInt(src.slice(i + 2, cierre), 16));
          i = cierre;
        } else {
          out += String.fromCharCode(parseInt(src.slice(i + 1, i + 5), 16));
          i += 4;
        }
        break;
      default: out += n;
    }
  }
  throw new Error("leerCadenaJs: cadena sin cerrar");
}

/** Todas las listas (`JSON.parse('[…]')` con vinos del Top 100) que hay en un fichero JS. */
export function listasDeJs(js: string): VinoWs[][] {
  const listas: VinoWs[][] = [];
  const re = /JSON\.parse\((['"])/g;
  for (let m; (m = re.exec(js)); ) {
    const { valor, fin } = leerCadenaJs(js, m.index + "JSON.parse(".length);
    re.lastIndex = fin;
    if (!valor.includes('"top100_rank"')) continue;
    const datos = JSON.parse(valor) as unknown;
    if (Array.isArray(datos)) listas.push(datos as VinoWs[]);
  }
  return listas;
}

/** URL del JS principal de la aplicación (`/static/js/main.<hash>.js`) en el HTML de la portada. */
export function scriptPrincipal(html: string): string | null {
  const m = html.match(/<script[^>]+src="([^"]*\/static\/js\/main\.[0-9a-f]+\.js)"/);
  return m ? new URL(m[1]!, BASE).href : null;
}

/**
 * Año → URL del trozo JS con su lista, sacado del JS principal: el mapa `"./wines-2025.json":[módulo, trozo]`
 * y el de hashes `"static/js/"+e+"."+{264:"c5973d17",…}[e]+".chunk.js"`. Los años sin trozo (el actual)
 * van dentro del principal.
 */
export function trozosPorAnio(js: string): Map<number, string> {
  const hashes = new Map<string, string>();
  const mh = js.match(/"static\/js\/"\s*\+\s*e\s*\+\s*"\."\s*\+\s*\{([^}]*)\}/);
  for (const [, id, hash] of (mh?.[1] ?? "").matchAll(/(\d+):"([0-9a-f]+)"/g)) hashes.set(id!, hash!);
  const out = new Map<number, string>();
  for (const [, anio, trozo] of js.matchAll(/"\.\/wines-(\d{4})\.json":\[\d+,(\d+)\]/g)) {
    const hash = hashes.get(trozo!);
    if (hash) out.set(Number(anio), new URL(`static/js/${trozo}.${hash}.chunk.js`, BASE).href);
  }
  return out;
}

const GENEROSO = /\b(port|porto|madeira|sherry|jerez|xer[eé]s|oloroso|amontillado|fino|manzanilla|palo cortado|pedro xim[eé]nez|montilla|marsala|banyuls|maury|rutherglen)\b/i;

export function tipoWs(v: Pick<VinoWs, "wine_full" | "color" | "wine_type">): PremioLeido["tipo"] {
  const t = tipoDeNombre(v.wine_full, null);
  if (t === "espumoso" || t === "generoso") return t;
  if (v.wine_type === "sparkling") return "espumoso";
  if (v.wine_type === "dessert") return GENEROSO.test(v.wine_full) ? "generoso" : "dulce";
  const color = (v.color ?? "").toLowerCase();
  if (color === "red") return "tinto";
  if (color === "white") return "blanco";
  if (color.startsWith("ros")) return "rosado";
  return t;
}

// Palabras que por sí solas no nombran un vino («Reserva», «White»): tras quitar la D.O. hace falta la marca.
const GENERICAS = new Set([
  "reserva", "gran", "crianza", "joven", "roble", "white", "red", "rose", "blanco", "tinto", "rosado",
  "brut", "nature", "extra", "seco", "dry", "old", "vines", "vinas", "viejas", "seleccion", "selection",
  "especial", "limitada", "edicion", "cosecha", "y", "de", "del", "la", "el", "en",
]);
const TRADUCCION: Record<string, string> = { White: "Blanco", Red: "Tinto", "Rosé": "Rosado" };
// Prefijos de razón social que no forman parte de la marca («Bodegas Marqués de Murrieta» → «Marqués de Murrieta»).
const PREFIJO_BODEGA = /^(?:Bodegas y Viñedos|Bodega y Viñedos|Viñedos y Bodegas|Bodegas|Bodega|Viñedos|Celler|Cellers|Cavas|Vinos|Compañía de Vinos|Grupo)\s+/i;
// Bodegas cuyo nombre es el del vino (château, domaine, quinta…): el nombre de la lista va detrás.
const FINCA = /^(?:Ch[aâ]teau|Clos|Domaine|Castello|Castello di|Tenuta|Quinta|Schloss|Mas|Finca|Pago)\b/i;

/** Quita la D.O. española del nombre (la que aparezca, en cualquier posición) y dice cuál era. */
export function quitarDenominacion(nombre: string, dos: readonly string[]): { resto: string; denominacion: string | null } {
  const palabras = nombre.split(" ");
  // Claves de cada palabra («Montilla-Moriles» → montilla, moriles): la D.O. debe cubrir palabras enteras.
  const claves = palabras.map((p) => claveTexto(p).split(" ").filter(Boolean));
  // La D.O. más larga primero («Ribera del Duero» antes que «Duero»).
  const ordenadas = [...dos].map((d) => ({ d, c: claveTexto(d).split(" ").filter(Boolean) })).sort((a, b) => b.c.length - a.c.length);
  for (const { d, c } of ordenadas) {
    if (c.length === 0) continue;
    for (let i = 0; i < palabras.length; i++) {
      const tokens: string[] = [];
      for (let j = i; j < palabras.length && tokens.length < c.length; j++) {
        tokens.push(...claves[j]!);
        if (tokens.length === c.length && tokens.every((t, k) => t === c[k])) {
          return { resto: limpiarEspacios([...palabras.slice(0, i), ...palabras.slice(j + 1)].join(" ")), denominacion: d };
        }
      }
    }
  }
  return { resto: nombre, denominacion: null };
}

/**
 * Nombre del vino en el catálogo. La lista da «<denominación> <cuvée>» («Rioja Pies Rotos», «Margaux»):
 * - en España se quita la D.O. y, si lo que queda no nombra un vino, se antepone la marca de la bodega
 *   («Marqués de Murrieta Reserva», «Alion»);
 * - fuera, las fincas (château, domaine, quinta…) llevan su nombre delante («Château Giscours Margaux»).
 */
export function nombreVinoWs(v: Pick<VinoWs, "winery_full" | "wine_full">, iso: string, dos: readonly string[]): { nombre: string; denominacion: string | null } {
  const bodega = limpiarEspacios(v.winery_full);
  const vino = limpiarEspacios(v.wine_full);
  if (iso !== "ES") return { nombre: FINCA.test(bodega) ? `${bodega} ${vino}` : vino, denominacion: null };
  const { resto, denominacion } = quitarDenominacion(vino, dos);
  const traducido = resto.split(" ").map((p) => TRADUCCION[p] ?? p).join(" ");
  const generico = claveTexto(traducido).split(" ").filter(Boolean).every((t) => GENERICAS.has(t));
  const marca = bodega.replace(PREFIJO_BODEGA, "");
  const nombre = generico ? limpiarEspacios(`${marca} ${traducido}`) : traducido;
  return { nombre: capitalizarSiMayusculas(nombre), denominacion };
}

/** Vino de la lista → premio (puntos, puesto y año de la lista). Null si falta lo esencial o el país no se conoce. */
export function premioWs(v: VinoWs, dos: readonly string[] = []): PremioLeido | null {
  const iso = ISO_DE_PAIS[limpiarEspacios(v.country ?? "")];
  if (!iso || !v.winery_full || !v.wine_full || !v.top100_year || !v.top100_rank) return null;
  const { nombre, denominacion } = nombreVinoWs(v, iso, dos);
  const anio = typeof v.vintage === "number" ? v.vintage : /^\d{4}$/.test(String(v.vintage ?? "")) ? Number(v.vintage) : null;
  const region = limpiarEspacios(v.region ?? "");
  return {
    idExterno: `${v.top100_year}-${v.id}`,
    url: BASE,
    nombre,
    anio,
    edicion: v.top100_year,
    medalla: null,
    puntos: typeof v.score === "number" ? v.score : null,
    distincion: `Top 100 · n.º ${v.top100_rank}`,
    mencion: null,
    productor: limpiarEspacios(v.winery_full),
    denominacion,
    tipo: tipoWs(v),
    pais: iso,
    region: region && region !== v.country ? region : null,
    destacado: true,
    crudo: {
      id: v.id, winery_full: v.winery_full, wine_full: v.wine_full, vintage: v.vintage, color: v.color,
      wine_type: v.wine_type, country: v.country, region: v.region, score: v.score, price: v.price,
      top100_year: v.top100_year, top100_rank: v.top100_rank,
    },
  };
}
