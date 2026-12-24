import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const BARBADILLO = "Bodegas Barbadillo";
const PIRINEOS = "Pirineos";
const VEGA_REAL = "Bodegas y Viñedos Vega Real";
const MANZANILLA = "D.O. Manzanilla-Sanlúcar de Barrameda";
const CADIZ = "Vino de la Tierra de Cádiz";

/** Nombre de los vinos que la tienda titula solo con la marca («Solear», «Cuco»), por el final de su URL. */
const NOMBRES: Record<string, string> = {
  solear: "Barbadillo Manzanilla Solear",
  "solear-saca-estacional": "Barbadillo Manzanilla Solear Saca Estacional",
  pastora: "Barbadillo Manzanilla Pastora Pasada en Rama",
  "nave-trinidad": "Barbadillo Manzanilla Nave Trinidad en Rama",
  "manzanilla-as-de-mirabras-sumatorio": "Barbadillo Manzanilla ÁS de Mirabrás Sumatorio",
  manzanillamuyfina: "Barbadillo Manzanilla MuyFina",
  "manzanilla-niepoort": "Barbadillo Manzanilla Niepoort",
  "manzanilla-en-rama-salicornia-ecologica": "Barbadillo Manzanilla en Rama Salicornia",
  principe: "Barbadillo Amontillado Príncipe",
  "obispo-gascon": "Barbadillo Palo Cortado Obispo Gascón",
  "cuco-oloroso-seco": "Barbadillo Oloroso Cuco",
  "san-rafael": "Barbadillo San Rafael",
  eva: "Barbadillo Eva Cream",
  laura: "Barbadillo Laura Moscatel",
  "la-cilla": "Barbadillo La Cilla Pedro Ximénez",
  "jopo-de-lobo-pedro-ximenez-ecologico": "Barbadillo Jopo de Lobo Pedro Ximénez",
  "bota-unica-alcalde": "Barbadillo Bota Única Alcalde",
  mirabras: "Barbadillo Mirabrás",
  "as-de-mirabras": "Barbadillo ÁS de Mirabrás",
  sabalo: "Barbadillo Sábalo",
  tamarix: "Barbadillo Tamarix",
  "barbadillo-blanco": "Castillo de San Diego",
  "tintilla-nude": "Barbadillo Tintilla Nude",
  "blanco-de-blancos": "Barbadillo Blanco de Blancos",
  "gewurztraminer-pirineos": "Pirineos Gewürztraminer",
  "chardonnay-pirineos": "Pirineos Chardonnay",
  magnumchardonnay: "Pirineos Chardonnay",
  "3404-barrica": "3404 Barrica",
  "3404-blanco-joven": "3404 Blanco",
  "montesierra-blanco-joven": "Montesierra Blanco",
  "montesierra-tinto-joven": "Montesierra Tinto",
  "vega-real-rueda": "Finca El Empecinado Verdejo",
};

/**
 * La tienda vende las tres bodegas del grupo (Barbadillo, Pirineos y Vega Real). La D.O. es la del campo
 * «Denominación de Origen» de cada ficha HTML, que la API no trae; vacío en los blancos y espumosos sin D.O.
 */
export function vinoBarbadillo(url: string, nombre: string, categorias: string[] = []): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const c = categorias.join(" ");
  const n = NOMBRES[ruta] ?? nombre.replace(/\bmagnum\b/i, "").replace(/\s+/g, " ").trim();
  const p: ParcialProducto = { nombre: n, bodega: BARBADILLO };
  if (/magnum/.test(ruta)) p.formato = "Magnum";
  const color = /rosad|rosa-rosae/i.test(ruta) ? "rosado" as const : /blanco|chardonnay|gewurz|rueda|verdejo|ice$|vi-cool|albarino/.test(ruta) || /blancos/i.test(c) ? "blanco" as const : "tinto" as const;

  if (/lazan|alquezar|3404|marbore|principio|montesierra|pirineos|magnumchardonnay/.test(ruta)) {
    return { ...p, bodega: PIRINEOS, tipo: color, denominacion: /alquezar-ice/.test(ruta) ? "Vino de España" : "D.O. Somontano" };
  }
  if (/vega-real|empecinado/.test(ruta)) {
    return { ...p, bodega: VEGA_REAL, tipo: color, denominacion: ruta === "vega-real-rueda" ? "D.O. Rueda" : "D.O. Ribera del Duero" };
  }
  if (/manzanillas/i.test(c) || /manzanilla|solear|pastora|nave-trinidad/.test(ruta)) return { ...p, tipo: "generoso", denominacion: MANZANILLA };
  if (/jereces/i.test(c) || /jopo/.test(ruta)) {
    return { ...p, tipo: /^(?:eva|laura|la-cilla)$|jopo|pedro-ximenez/.test(ruta) ? "dulce" : "generoso", denominacion: "D.O. Jerez-Xérès-Sherry" };
  }
  if (/toto/.test(ruta)) return { ...p, tipo: "espumoso", denominacion: "Vino de España" };
  if (/lagar-do-navegante/.test(ruta)) return { ...p, tipo: "blanco", denominacion: "D.O. Rías Baixas" };
  if (/verdejo/.test(ruta)) return { ...p, tipo: "blanco", denominacion: "D.O. Rueda" };
  p.tipo = color;
  if (/mirabras|sabalo|patinegro|alba-balbaina|tintilla|quadis|barbadillo-tinto/.test(ruta)) p.denominacion = CADIZ;
  else if (/tamarix|vi-cool|^barbadillo-(?:blanco|rosado|blanco-semidulce.*)$|blanco-de-blancos/.test(ruta)) p.denominacion = "Vino de España";
  return p;
}

/** Formato más barato de cada ficha: el precio del JSON-LD es el mínimo de la página y no dice de qué botella es. */
export function formatoBarbadillo(url: string): string | null {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  if (/magnum/.test(ruta)) return "Magnum";
  if (/50-aniversario/.test(ruta)) return "4 litros";
  return /^(?:pastora|nave-trinidad|solear|solear-saca-estacional|jopo-de-lobo.*|la-cilla|laura|san-rafael|obispo-gascon.*|principe.*|cuco.*|reliquia-.*|bota-unica-alcalde)$/.test(ruta) ? "37,5 cl" : null;
}

const adaptador: AdaptadorSitio = {
  dominios: ["barbadillo.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Tienda del grupo: Pirineos y Vega Real van a su bodega; fuera packs, vinagres, brandis, vermuts, spritz y sin alcohol. robots.txt excluye las URL con «?» (toda la API): se lee el HTML de cada ficha.",
  rutas: {
    patronFicha: /\/producto\/[a-z0-9-]+\/?$/,
    // «Arboledilla» se vende como pareja (Levante y Poniente).
    excluir: /\/producto\/(?:[^/]*(?:estuche|lata-|tarjeta|pack-|caja-|coleccion|gama-|vinagre|brandy|ataman|spritz|zero|mixed|prueba|visita|gift)|arboledilla-)/,
  },
  evidenciasMin: 0,
  bodegaSitio: BARBADILLO,
  selectores: { contenido: ".block-infoproduct, .block-infocata, meta[name=description]", quitar: ".related, .upsells" },
  formatoDeUrl: formatoBarbadillo,
  extraerVino: (f) => {
    // «formato» solo sirve para los productos de la API; aquí lo da `formatoDeUrl`.
    const { formato: _, ...vino } = vinoBarbadillo(f.url, f.vino.nombre, f.$(".block-infoproduct a[href*='/vinos/']").toArray().map((a) => f.$(a).text()));
    return vino;
  },
  minimoVinos: 60,
};

export default adaptador;
