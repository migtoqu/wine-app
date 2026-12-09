import { limpiarEspacios } from "../../../lib/texto.ts";
import { extraerVariedades } from "../extraer.ts";
import { grado, texto, tipoPorUvaPrincipal } from "./comun.ts";
import type { AdaptadorSitio, FichaAdaptador, ParcialVino } from "./tipos.ts";

/**
 * Web del grupo Félix Solís Avantis. Sus bodegas (`/winery/…`) son Félix Solís en La Mancha y
 * Valdepeñas y Pagos del Rey en Rioja, Ribera del Duero, Rueda y Toro; cada ficha `/wine/<vino>/`
 * dice su zona en la miga («D.O. Rueda / Blume»), que decide la bodega. También vende vinos de
 * Chile, Nueva Zelanda y Sudáfrica (fuera) y bebidas a base de vino (sangría, desalcoholizados: fuera).
 * Monterrei y Rías Baixas (Medusa, Pulpo) son de Pagos del Rey (su web los lista); Paternina, a revisión.
 */
const PAGOS_DEL_REY = /rioja|ribera del duero|rueda|toro|castilla y le[oó]n|monterrei|r[ií]as baixas/i;
const FELIX_SOLIS = /la mancha|valdepe[ñn]as|tierra de castilla$|varietal|cuv[eé]e|otros/i;
const EXTRANJERO = /chile|zelanda|zealand|africa|western cape/i;

/** Zona de la miga → texto de D.O. («Vino Varietal», «Cuvée Especial», «Otros» → Vino de España). */
export function denominacionFsa(zona: string): string | undefined {
  const z = limpiarEspacios(zona);
  if (!z) return undefined;
  if (/^d\.?\s?o|^vino de la tierra/i.test(z)) return limpiarEspacios(z.replace(/^D\.O\.Ca\.\s*/i, "D.O.Ca. "));
  if (/varietal|cuv[eé]e|otros/i.test(z)) return "Vino de España";
  return undefined;
}

/** Bodega del grupo según la zona; null si la web no lo dice (a revisión). */
export function bodegaFsa(zona: string): string | null {
  if (PAGOS_DEL_REY.test(zona)) return "Pagos del Rey";
  if (FELIX_SOLIS.test(zona)) return "Félix Solís";
  return null;
}

/** Valor de un dato de la ficha (`h6` con el título y `h5` con el valor). */
function dato(f: FichaAdaptador, titulo: RegExp): string | null {
  const h6 = f.$("h6").filter((_, x) => titulo.test(limpiarEspacios(f.$(x).text()))).first();
  return h6.length ? limpiarEspacios(h6.next("h5").text()) || null : null;
}

const adaptador: AdaptadorSitio = {
  dominios: ["felixsolisavantis.com"],
  version: 2,
  modo: "completa",
  notas: "Cobertura 2026-12-09. Web del grupo: los vinos de Pagos del Rey (Rioja, Ribera, Rueda, Toro) iban a Félix Solís con «otra D.O.» y las entradas del blog contaban como vinos.",
  rutas: {
    listados: [
      "/winery/felix-solis-la-mancha/", "/winery/felix-solis-valdepenas/", "/winery/pagos-del-rey-la-rioja/",
      "/winery/pagos-del-rey-ribera-del-duero/", "/winery/pagos-del-rey-rueda/", "/winery/pagos-del-rey-toro/",
    ],
    sitemaps: ["/wine-sitemap.xml", "/wine-sitemap2.xml"],
    // El sitemap trae unos 50 vinos de Chile y Nueva Zelanda que se leen para descartarlos.
    maxFichas: 400,
    patronFicha: /^https:\/\/felixsolisavantis\.com\/wine\/[a-z0-9-]+\/?$/,
    excluir: /\/wine\/[a-z0-9-]*(?:sangria|gluhwein|frisse|desalcoholizado|low-alcohol|0-0)[a-z0-9-]*\/?$/,
    canonica: (u) => (/^https:\/\/felixsolisavantis\.com\/wine\/[a-z0-9-]+$/.test(u) ? `${u}/` : u),
  },
  selectores: { nombre: ".single-title h1", imagen: "img.bottle-pic" },
  evidenciasMin: 0,
  bodegaSitio: "Félix Solís",
  marcas: [],
  extraerVino: (f) => {
    const zona = texto(f, ".single-title h2 > span");
    const estilo = dato(f, /^estilo$/i) ?? "";
    // Vinos de fuera de España y bebidas a base de vino: no son fichas de la app.
    if (!zona || EXTRANJERO.test(zona) || /bebida|sangr[ií]a/i.test(estilo)) return { nombre: "" };
    const n = texto(f, ".single-title h1");
    const p: ParcialVino = { bodega: bodegaFsa(zona) };
    if (n) p.nombre = limpiarEspacios(n.replace(/\s*\((?:agotad[ao])\)\s*$/i, "").replace(/\s+[–-]\s+sin alcohol$/i, ""));
    const den = denominacionFsa(zona);
    if (den) p.denominacion = den;
    // El dato ya es el grado: «13%» (sin «vol», que `grado` pide a un «%» suelto).
    const g = grado(`${dato(f, /^graduaci[oó]n/i) ?? ""} vol`);
    if (g) p.grado = g;
    const uvas = dato(f, /^variedad/i);
    // La ficha dice sus uvas: si no se reconocen («Pinot Grigio»), no valen las que el genérico
    // encuentre en el texto de la zona.
    const variedades = uvas ? extraerVariedades(uvas) : f.vino.variedades;
    p.variedades = variedades;
    // El tipo sale del estilo, del nombre (rosado) o de la uva principal: el texto de la ficha
    // habla de otros vinos de la marca y confunde al genérico.
    const nombre = p.nombre ?? f.vino.nombre;
    if (/espumoso|gasificado|frizzante/i.test(estilo)) p.tipo = "espumoso";
    else if (/\b(?:rosado|ros[eé])\b/i.test(nombre)) p.tipo = "rosado";
    else {
      const t = tipoPorUvaPrincipal(variedades) ?? (/\b(?:blanco|white|pinot grigio|moscato)\b/i.test(nombre) ? "blanco" : null);
      if (t) p.tipo = t;
    }
    return p;
  },
  minimoVinos: 80,
};
export default adaptador;
