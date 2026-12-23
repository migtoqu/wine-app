import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

const MURRIETA = "Marques de Murrieta";
const BARRANTES = "Pazo de Barrantes";

/** La tienda no da color ni D.O. Pazo Barrantes (Rías Baixas) es del grupo y tiene su ficha en el catálogo. */
export function vinoMurrieta(url: string, nombre: string): ParcialVino {
  const de = (n: string, tipo: ParcialVino["tipo"]): ParcialVino => ({ nombre: n, tipo, denominacion: "D.O.Ca. Rioja", bodega: MURRIETA });
  const rias = (n: string): ParcialVino => ({ nombre: n, tipo: "blanco", denominacion: "D.O. Rías Baixas", bodega: BARRANTES });
  // El nombre manda: hay un Marqués de Murrieta con la URL copiada de Pazo Barrantes.
  if (/comtesse/i.test(nombre)) return rias("La Comtesse de Pazo Barrantes");
  if (/barrantes/i.test(nombre)) return rias("Pazo Barrantes Gran Vino");
  if (/ygay/i.test(nombre)) {
    return /blanco/i.test(`${nombre} ${url}`) ? de("Castillo Ygay Blanco Gran Reserva Especial", "blanco") : de("Castillo Ygay Gran Reserva Especial", "tinto");
  }
  if (/dalmau/i.test(nombre)) return de("Dalmau", "tinto");
  if (/capellan[ií]a/i.test(nombre)) return de("Capellanía", "blanco");
  if (/primer ros/i.test(nombre)) return de("Primer Rosé", "rosado");
  if (/murrieta/i.test(nombre)) return de(/gran reserva/i.test(nombre) ? "Marqués de Murrieta Gran Reserva" : "Marqués de Murrieta Reserva", "tinto");
  return { nombre: "" };
}

/** Shopify con un producto por formato (botella, mágnum, cajas de 3 y 6): se juntan por nombre y añada. */
const adaptador: AdaptadorSitio = {
  dominios: ["marquesdemurrieta.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Sin tipo ni D.O. en la tienda (13 a revisión); Capellanía es blanco; fuera champán Gosset, subastas, experiencias y precios de socio.",
  rutas: {
    patronFicha: /\/products\/[^/?#]+$/,
    excluir: /\/products\/[^?#]*(?:gosset|venta-exclusiva|unidades-limitadas|subasta|auction|experiencia|cata-de|vela-|crea-tu)/i,
  },
  evidenciasMin: 0,
  bodegaSitio: MURRIETA,
  marcas: [],
  extraerVino: (f) => vinoMurrieta(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoMurrieta(p.url, p.vino.nombre),
  minimoVinos: 9,
};
export default adaptador;
