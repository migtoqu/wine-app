import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const ANTIGUA = "Finca Antigua";
const VALPIEDRA = "Finca Valpiedra";
const MONTEPEDROSO = "Finca Montepedroso";

/** Tienda de Familia Martínez Bujanda: tres fincas, Viña Bujanda (Rioja) y las marcas de Cosecheros y Criadores. */
export function vinoBujanda(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const cosecheros = /cosecheros-y-criadores/.test(url);
  let n = nombre.replace(/\s*[–-]\s*vino de autor|\bmagnum\b|\b0[.,]50?\s?cl\b|\b20\d\d\b/gi, " ")
    .replace(/ 0\s*$/, "").replace(/^clavis\s*$/i, "Clavis").replace(/^fizzy\s*[–-]\s*/i, "").replace(/\s*[–-]\s*orange wine/i, " Orange Wine").replace(/\s+/g, " ").trim();
  if (cosecheros && n === n.toUpperCase()) n = n.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase()).replace(/ En /, " en ");
  if (/reserva-blanco/.test(ruta)) n = "Finca Valpiedra Blanco Reserva";
  const montepedroso = /montepedroso/.test(ruta);
  const antigua = !cosecheros && /finca-antigua|clavis|zagal|cueva-del-granero/.test(ruta);
  const p: ParcialProducto = {
    nombre: n,
    bodega: montepedroso ? MONTEPEDROSO : antigua ? ANTIGUA : VALPIEDRA,
    tipo: /antigua-moscatel/.test(ruta) ? "dulce" : /rosado/.test(ruta) ? "rosado"
      : /blanco|viura|verdejo|enoteca|orange|moscatel/.test(ruta) ? "blanco" : "tinto",
    denominacion: montepedroso ? "D.O. Rueda"
      : /cueva-del-granero|candidato/.test(ruta) ? "Vino de España"
      : /zagal/.test(ruta) || cosecheros ? "Vino de la Tierra de Castilla"
      : antigua ? "D.O. La Mancha" : "D.O.Ca. Rioja",
  };
  if (/magnum/.test(ruta)) p.formato = "Magnum";
  else if (/0-50cl/.test(ruta)) p.formato = "50 cl";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["familiamartinezbujanda.com", "fincaantigua.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Cada vino a su finca (Antigua, Valpiedra o Montepedroso) con su D.O.; fuera lotes, estuches, visitas y bag in box.",
  rutas: {
    patronFicha: /\/tienda\/(?:vinos|cosecheros-y-criadores|05cl)\/(?:[^/?#]+\/)*[^/?#]+\/?$/,
    excluir: /lote|estuche|coleccion|en-penin|blancos-sobre-lias|bag-box|legacy|presentaciones-especiales|visitas-|\/(?:en|de)\//,
  },
  evidenciasMin: 0,
  bodegaSitio: ANTIGUA,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoBujanda(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 36,
};

export default adaptador;
