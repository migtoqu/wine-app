// Decanter World Wine Awards (DWWA): resultados públicos de awards.decanter.com.
// La web pública (una SPA) pide al servicio de resultados un único JSON por edición con todos los
// vinos de un país: productor, nombre, añada, región, color, estilo, medalla (código) y puntos.
// Solo hechos: nunca las notas de cata de la ficha ni el certificado.
import type { Medalla, PremioLeido } from "../../lib/premios.ts";
import { limpiarEspacios } from "../../lib/texto.ts";

export const API = "https://decanterresultsapi.decanter.com/api";
export const WEB = "https://awards.decanter.com";

/** Un vino del JSON de resultados (campos que se usan; el resto va tal cual a `crudo`). */
export interface ResultadoDwwa {
  id: number;
  producer: string | null;
  name: string | null;
  award: number;
  score: number | null;
  country: string | null;
  region: string | null;
  subRegion: string | null;
  vintage: string | null;
  color: string | null;
  style: string | null;
  competitionYear: number;
  competitionType?: string;
}

/** Códigos de `award` según la propia web (enum de su JavaScript, 2026-11-30). */
export const DISTINCIONES: Record<number, string> = {
  1: "International Trophy",
  2: "Best in Show",
  3: "Regional Trophy",
  4: "Platinum",
  5: "Gold",
  6: "Silver",
  7: "Bronze",
  8: "Commended",
};

/**
 * Países que se leen (nombre en Decanter → ISO 3166-1). España entera; del resto, solo los vinos
 * con las distinciones más altas (ver lib/premios.ts). «USA» no existe: es «United States».
 */
export const PAISES: Record<string, string> = {
  "Spain": "ES",
  "France": "FR",
  "Italy": "IT",
  "Portugal": "PT",
  "Germany": "DE",
  "Austria": "AT",
  "Greece": "GR",
  "Hungary": "HU",
  "United States": "US",
  "Argentina": "AR",
  "Chile": "CL",
  "Australia": "AU",
  "New Zealand": "NZ",
  "South Africa": "ZA",
};

export function urlResultados(edicion: number, pais = "Spain"): string {
  return `${API}/DWWA/${edicion}/wines/search?country=${encodeURIComponent(pais)}`;
}

export function urlFicha(edicion: number, id: number): string {
  return `${WEB}/DWWA/${edicion}/wines/${id}`;
}

/**
 * Medalla equivalente. Platinum, Best in Show y los trofeos van por encima del oro (como el
 * «Gran Oro» de otros concursos); la distinción exacta va en `mencion`. Commended no es medalla.
 */
export function medallaDwwa(award: number): Medalla | null {
  if (award >= 1 && award <= 4) return "gran_oro";
  if (award === 5) return "oro";
  if (award === 6) return "plata";
  if (award === 7) return "bronce";
  return null;
}

const CRIANZAS = /^(crianza|reserva|gran reserva)$/i;
/** Regiones de Decanter que no son una D.O. con ese nombre. */
const REGION_A_DO: Record<string, string | null> = {
  "Sherry": "Jerez",
  "Vino de España": null,
  "The Islands": null, // la isla (Mallorca, Isla de Menorca…) va en subRegion
  "Not Applicable": null,
};
const SIN_SUBREGION = /^(not applicable|n\/?a|)$/i;

const vacio = (s: string | null | undefined) => !s || /^(none|null|n\/?a)$/i.test(s.trim());

/** Nombre del vino: si Decanter no lo da («None»), el del productor; la crianza de subRegion se añade si falta. */
export function nombreVino(r: ResultadoDwwa): string {
  const productor = limpiarEspacios(r.producer ?? "");
  let nombre = vacio(r.name) ? productor : limpiarEspacios(r.name!);
  const sub = limpiarEspacios(r.subRegion ?? "");
  if (CRIANZAS.test(sub) && !nombre.toLowerCase().includes(sub.toLowerCase())) nombre = `${nombre} ${sub}`;
  return nombre;
}

export function denominacionDwwa(r: ResultadoDwwa): string | null {
  const region = limpiarEspacios(r.region ?? "");
  const sub = limpiarEspacios(r.subRegion ?? "");
  const subEsLugar = !SIN_SUBREGION.test(sub) && !CRIANZAS.test(sub) && !/^(fino|manzanilla|amontillado|oloroso|palo cortado|cream|pedro xim[eé]nez|moscatel)$/i.test(sub);
  if (region in REGION_A_DO) return REGION_A_DO[region] ?? (subEsLugar ? sub : null);
  return region || null;
}

export function tipoDwwa(r: ResultadoDwwa): PremioLeido["tipo"] {
  const estilo = (r.style ?? "").toLowerCase();
  if (estilo.startsWith("sparkling")) return "espumoso";
  if (estilo.startsWith("fortified")) return "generoso";
  if (estilo.startsWith("sweet")) return "dulce";
  switch ((r.color ?? "").toLowerCase()) {
    case "red": return "tinto";
    case "white": return "blanco";
    case "rosé":
    case "rose": return "rosado";
    case "orange": return "naranja";
    default: return null;
  }
}

/** El JSON de una edición: lista de resultados (vacía si la respuesta no es una lista). */
export function parsearResultados(json: string): ResultadoDwwa[] {
  const datos = JSON.parse(json) as unknown;
  if (!Array.isArray(datos)) return [];
  return datos.filter((x): x is ResultadoDwwa => typeof x === "object" && x !== null && typeof (x as ResultadoDwwa).id === "number");
}

/** Región tal como la da Decanter (para la bodega creada); nada si no aplica. */
export function regionDwwa(r: ResultadoDwwa): string | null {
  const region = limpiarEspacios(r.region ?? "");
  // En España, el nombre de la D.O. cuando Decanter usa otro («Sherry» → Jerez).
  const enEspanol = REGION_A_DO[region];
  if (enEspanol) return enEspanol;
  if (!region || SIN_SUBREGION.test(region) || region === "Vino de España" || region === "The Islands") {
    const sub = limpiarEspacios(r.subRegion ?? "");
    return sub && !SIN_SUBREGION.test(sub) && !CRIANZAS.test(sub) ? sub : null;
  }
  return region;
}

export function premioDwwa(r: ResultadoDwwa, edicion = r.competitionYear): PremioLeido | null {
  const distincion = DISTINCIONES[r.award];
  if (!distincion) return null; // sin premio («No Award», «Missing»…)
  const medalla = medallaDwwa(r.award);
  const anio = /^\d{4}$/.test(r.vintage ?? "") ? Number(r.vintage) : null;
  // Sin país, la petición era la de España; un país que no está en PAISES no se lee.
  const nombrePais = limpiarEspacios(r.country ?? "");
  const pais = nombrePais ? PAISES[nombrePais] : "ES";
  if (!pais) return null;
  return {
    idExterno: `${edicion}-${r.id}`,
    url: urlFicha(edicion, r.id),
    nombre: nombreVino(r),
    anio: anio && anio >= 1800 && anio <= 2100 ? anio : null,
    edicion,
    medalla,
    puntos: typeof r.score === "number" && r.score > 0 && r.score <= 100 ? r.score : null,
    distincion,
    // La distinción exacta cuando la medalla la resume (Platinum, Best in Show, trofeos).
    mencion: medalla === "gran_oro" ? distincion : null,
    productor: vacio(r.producer) ? null : limpiarEspacios(r.producer!),
    // Las D.O. del catálogo son españolas: fuera de España no se busca ninguna.
    denominacion: pais === "ES" ? denominacionDwwa(r) : null,
    tipo: tipoDwwa(r),
    pais,
    region: regionDwwa(r),
    crudo: { ...r },
  };
}
