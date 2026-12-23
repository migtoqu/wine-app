import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

const PARIENTE = "Bodegas José Pariente";
const VILERMA = "A Vilerma";

/**
 * Tres casas en una tienda: José Pariente (Rueda), Prieto Pariente (viñedos de Castilla y León, sin
 * D.O. salvo Bierzo y Cebreros) y A Vilerma (Ribeiro), que tiene su propia ficha en el catálogo.
 */
export function vinoPariente(url: string, nombre: string): ParcialVino {
  const de = (n: string, tipo: ParcialVino["tipo"], denominacion: string, bodega = PARIENTE): ParcialVino => ({ nombre: n, tipo, denominacion, bodega });
  const CYL = "Vino de la Tierra de Castilla y León";
  if (/maino-da-vilerma/.test(url)) return de("Maino da Vilerma", "blanco", "D.O. Ribeiro", VILERMA);
  if (/picanon/.test(url)) return de("El Picañón", "tinto", "D.O. Ribeiro", VILERMA);
  if (/vilerma/.test(url)) return de("A Vilerma", "blanco", "D.O. Ribeiro", VILERMA);
  if (/o-chan/.test(url)) return de("O Chan de Prieto Pariente", "blanco", "D.O. Bierzo");
  if (/confines/.test(url)) return de("Los Confines de Prieto Pariente", "tinto", "D.O.P. Cebreros");
  if (/viognier/.test(url)) return de("Viognier de Prieto Pariente", "blanco", CYL);
  if (/origen/.test(url)) return de("El Origen de Prieto Pariente", "tinto", CYL);
  if (/la-provincia/.test(url)) return de("La Provincia de Prieto Pariente", "tinto", CYL);
  if (/victoria-rosado/.test(url)) return de("Victoria Rosado", "rosado", CYL);
  if (/apasionado/.test(url)) return de("Apasionado de José Pariente", "dulce", "D.O. Rueda");
  if (/sauvignon/.test(url)) return de("José Pariente Sauvignon Blanc", "blanco", "D.O. Rueda");
  return de(/^finca /i.test(nombre) ? `José Pariente ${nombre}` : nombre, "blanco", "D.O. Rueda");
}

const adaptador: AdaptadorSitio = {
  dominios: ["josepariente.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. D.O. por vino (los de Prieto Pariente salían como Rueda), A Vilerma a su bodega, fuera lotes y bonos de enoturismo.",
  rutas: {
    patronFicha: /\/producto\/[a-z0-9-]+\/?$/,
    excluir: /\/producto\/[^?#]*(?:parajes|familia-pariente|rueda-ribeiro|coleccion|horizontal|vertical|estuche|enoturismo|portabotellas)/,
  },
  evidenciasMin: 0,
  bodegaSitio: PARIENTE,
  marcas: [],
  extraerVino: (f) => vinoPariente(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoPariente(p.url, p.vino.nombre),
  minimoVinos: 14,
};
export default adaptador;
