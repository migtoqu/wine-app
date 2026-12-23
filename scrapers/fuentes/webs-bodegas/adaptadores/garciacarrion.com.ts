import { limpiarEspacios } from "../../../lib/texto.ts";
import type { TipoVino } from "../extraer.ts";
import { texto } from "./comun.ts";
import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

/**
 * J. García Carrión: una tienda Shopify para todas las bodegas del grupo. La ficha dice la D.O. sobre
 * el nombre («D.O.P. Ribera del Duero», «Sin DO»), la marca, el color y el formato («Caja De 6 botellas
 * de 750 ml.»): el catálogo `/products.json` no trae ninguno de los cuatro, y el precio de la caja se
 * guardaba como el de una botella. Los nombres se repiten entre D.O. («Pata Negra Crianza» de Rioja,
 * Valdepeñas y Ribera).
 */
const CARRION = "García Carrión 1890";
const JAUME_SERRA = "Jaume Serra";
const ARNAIZ = "Garcia Carrion 1890, S.l. Viña Arnaiz";
const MAYOR_CASTILLA = "Bodegas y Viñedos Mayor de Castilla";

/** Bodega del grupo: la de la marca si es suya; si no, la que el grupo tiene en esa D.O. */
export function bodegaCarrion(nombre: string, zona: string): string {
  if (/^mayor de castilla/i.test(nombre) || /rueda/i.test(zona)) return MAYOR_CASTILLA;
  if (/jaume serra|lucentum|vinya del mar/i.test(nombre) || /cava|pened[eé]s|catalu[nñ]/i.test(zona)) return JAUME_SERRA;
  if (/ribera del duero/i.test(zona)) return ARNAIZ;
  return CARRION;
}

/** «D.O.P. Ribera del Duero» → «D.O. Ribera del Duero»; «Sin DO» → Vino de España. */
export function denominacionCarrion(zona: string): string | undefined {
  const z = limpiarEspacios(zona);
  if (!z) return undefined;
  if (/^sin\s+d/i.test(z)) return "Vino de España";
  const d = z.replace(/^d\.?\s?o\.?\s?(?:p\.?|ca\.?)?\s*/i, "");
  return /^rioja/i.test(d) ? "D.O.Ca. Rioja" : `D.O. ${d}`;
}

/**
 * Formato según la URL: «…-6-botellas-de-750-ml-…» y «…-vdf3-3-4x6-…» (botellas de 3/4 en cajas de 6).
 * El verdejo de Pata Negra no lo dice en ningún sitio; cuesta lo que la caja de 6 de los demás.
 */
export function formatoCarrion(url: string): string | null {
  const m = url.match(/-(\d{1,2})-(?:botellas|latas)-de-(\d+)-?ml/i);
  if (m) return `Caja de ${m[1]} botellas de ${m[2]} ml`;
  return /-3-?4x6(?:-|$)|pata-negra-rueda-verdejo-0+11596$/i.test(url) ? "Caja de 6 botellas de 750 ml" : null;
}

const ROSADO = /rosad[oa]|ros[eé](?!\p{L})|\bpink\b/iu;
const esRosado = (url: string, nombre: string, color: string) => /rosad|rsdo|-rose-/i.test(url) || ROSADO.test(`${nombre} ${color}`);

export function nombreCarrion(titulo: string, zona: string, url: string, color: string): string {
  let n = limpiarEspacios(titulo)
    .replace(/^(?:vino|cava)\s+(?=\S+\s+\S)/i, "")
    .replace(/\s+20\d{2}$/, "").replace(/\s+m[aá]gnum\b/i, "")
    .replace(/Marques\b/, "Marqués").replace(/Señorio\b/, "Señorío").replace(/Jovén/, "Joven").replace(/Arnaiz\b/, "Arnáiz")
    .replace(/San Simon\b/, "San Simón").replace(/^Opera\b/, "Ópera").replace(/\bairen$/i, "Airén").replace(/\bRose$/, "Rosé");
  // Misma gama en varias D.O.: la D.O. va en el nombre, como en la etiqueta.
  const lugar = zona.match(/rioja|valdepe[ñn]as|ribera del duero|toro|la mancha/i)?.[0];
  const marca = n.match(/^Pata Negra\b/)?.[0] ?? (/rioja/i.test(zona) ? n.match(/^Viña Arnáiz\b/)?.[0] : undefined);
  if (lugar && marca && !n.toLowerCase().includes(lugar.toLowerCase()) && !/\b(?:oro|cepas viejas|reservado)\b/i.test(n)) {
    n = limpiarEspacios(`${marca} ${lugar} ${n.slice(marca.length)}`);
  }
  if (esRosado(url, "", color) && !ROSADO.test(n)) n += " Rosado";
  // «Pata Negra» y «Castillo San Simón» a secas son los blancos.
  else if (/^(?:Pata Negra Rioja|Castillo San Simón)$/.test(n) && /blanco/i.test(`${url} ${color}`)) n += " Blanco";
  return n;
}

export function tipoCarrion(nombre: string, url: string, color: string, zona: string): TipoVino | undefined {
  if (/\/products\/(?:cava|espumoso|esp|charm)-/i.test(url) || /cava/i.test(zona) || /espumoso|cava/i.test(color)) return "espumoso";
  if (/joven jord[aá]n/i.test(nombre)) return "espumoso";
  if (esRosado(url, nombre, color)) return "rosado";
  // El roble de Señorío de los Llanos está etiquetado como blanco.
  if (/\b(?:roble|crianza|reserva)\b/i.test(nombre)) return "tinto";
  return /tinto/i.test(color) ? "tinto" : /blanco/i.test(color) ? "blanco" : undefined;
}

const adaptador: AdaptadorSitio = {
  dominios: ["garciacarrion.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Web del grupo: todo iba a Jaume Serra o a revisión (60 vinos con «otra D.O.»), y las cajas de 6 salían al precio de una botella.",
  rutas: {
    listados: [
      "/collections/tinto", "/collections/tinto?page=2", "/collections/tinto?page=3", "/collections/blanco", "/collections/blanco?page=2",
      "/collections/rosado", "/collections/cava", "/collections/espumosos", "/collections/magnum", "/collections/benjamines",
    ],
    maxFichas: 200,
    // Los códigos de barras («8411277207498_2») son el catálogo interno, sin ficha.
    patronFicha: /^https:\/\/garciacarrion\.com\/products\/[a-z][^/?#]+$/,
    // Estuches de varios vinos, cócteles, sin alcohol y vino de mesa, sangría y zumos Don Simón.
    excluir: /\/products\/[^?#]*(?:estuche|bellini|mimosa|sin-alcohol|sidra|sangria|verano|don-simon|zumo|nectar|perfume|disfruta|caldo|gazpacho)/i,
    canonica: (u) => u.replace(/\/collections\/[^/]+(?=\/products\/)/, "").replace(/[?#].*$/, ""),
  },
  selectores: {
    nombre: "h1.product__title",
    precio: "[data-product-price]",
    formato: "[data-wim-formato-value]",
  },
  formatoDeUrl: formatoCarrion,
  evidenciasMin: 0,
  bodegaSitio: CARRION,
  marcas: [],
  extraerVino: (f) => {
    // Alguna ficha viene sin D.O. ni color (Antaño rosado): la D.O. está en la URL.
    const deUrl = f.url.match(/\/products\/vi(?:no)?-.*-(rioja|rueda|toro|valdepenas|jumilla|ribera-del-duero)-/)?.[1]?.replace(/-/g, " ").replace("valdepenas", "valdepeñas");
    const zona = texto(f, ".wim-jgc-metafields--eyebrow h2") || (deUrl ? `D.O.P. ${deUrl}` : /\/espumoso-don-luciano-/.test(f.url) ? "Sin DO" : "");
    const color = limpiarEspacios(f.$(".product__content .wim-jgc-metafields--body p").toArray().map((x) => f.$(x).text()).join(" "));
    const titulo = texto(f, "h1.product__title");
    // Sin D.O. ni color no es un vino (zumos, caldos, merchandising).
    if (!titulo || (!zona && !/tinto|blanco|rosado|cava|espumoso/i.test(color))) return { nombre: "" };
    const nombre = nombreCarrion(titulo, zona, f.url, color);
    const p: ParcialVino = { nombre, bodega: bodegaCarrion(nombre, zona) };
    const den = denominacionCarrion(zona);
    if (den) p.denominacion = den;
    const tipo = tipoCarrion(nombre, f.url, color, zona);
    if (tipo) p.tipo = tipo;
    return p;
  },
  minimoVinos: 90,
};
export default adaptador;
