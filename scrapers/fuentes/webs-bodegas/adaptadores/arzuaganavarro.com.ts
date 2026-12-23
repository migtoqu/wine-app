import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

/**
 * Pago Florentino (Malagón) tiene D.O. propia. Los dos chardonnay (Fan D'Oro y Pago Mota) no llevan
 * D.O. en la web, y Ribera del Duero no admite esa uva: vino sin D.O. El resto es Ribera del Duero.
 */
export function vinoArzuaga(url: string, nombre: string): ParcialVino {
  if (/\/pago-florentino/.test(url)) return { nombre: "Pago Florentino", tipo: "tinto", denominacion: "D.O. Pago Florentino" };
  if (/\/fan-/.test(url)) return { nombre: "Fan D'Oro", tipo: "blanco", denominacion: "Vino de España" };
  if (/\/pago-mota/.test(url)) return { nombre: "Pago Mota", tipo: "blanco", denominacion: "Vino de España" };
  const denominacion = "D.O. Ribera del Duero";
  if (/\/laderas-del-norte/.test(url)) return { nombre: "Laderas del Norte", tipo: "tinto", denominacion };
  if (/\/blanco-de-bodega/.test(url)) return { nombre: "Blanco de Bodega Albillo", tipo: "blanco", denominacion };
  return { nombre, tipo: /rosae/.test(url) ? "rosado" : "tinto", denominacion };
}

/**
 * Arzuaga Navarro. La tienda (WooCommerce en `tienda.`) vende también champán Philipponnat y Collet,
 * oportos Taylor's y albariños Pazo de Rubianes, que se colaban como vinos de la casa. Laderas del
 * Norte solo está en la web.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["arzuaganavarro.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Fuera la reventa (champán, oporto y albariño); D.O. por vino.",
  rutas: {
    listados: ["https://www.arzuaganavarro.com/vinos"],
    patronFicha: /^https:\/\/(?:tienda\.arzuaganavarro\.com\/producto\/[a-z0-9-]+|www\.arzuaganavarro\.com\/vinos\/laderas-del-norte)\/?$/,
    excluir: /\/producto\/(?:taylors|philipponnat|champagne|albarino|pack|estuche|aove|jabon|crema|aceite|licor|orujo)/,
  },
  evidenciasMin: 0,
  extraerVino: (f) => vinoArzuaga(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoArzuaga(p.url, p.vino.nombre),
  minimoVinos: 13,
};
export default adaptador;
