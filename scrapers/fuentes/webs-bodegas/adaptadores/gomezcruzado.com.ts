import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const VINOS: [RegExp, string, "tinto" | "blanco"][] = [
  [/cerro-las-cuevas/, "Cerro Las Cuevas", "tinto"],
  [/montes-obarenes/, "Montes Obarenes", "blanco"],
  [/pancrudo/, "Pancrudo", "tinto"],
  [/honorable/, "Honorable", "tinto"],
  [/vina-dorana/, "Viña Dorana", "tinto"],
  [/vina-motulleri/, "Viña Motúlleri Gran Reserva", "tinto"],
  [/predilecto/, "El Predilecto", "tinto"],
  [/vendimia-seleccionada/, "Vendimia Seleccionada", "tinto"],
  [/blanco/, "Blanco 2º Año", "blanco"],
  [/reserva/, "Reserva", "tinto"],
  [/crianza/, "Crianza", "tinto"],
];

/** La misma lista de vinos en la web (`/vinos-de-rioja/`) y en la tienda, cada una con sus nombres. */
export function vinoGomezCruzado(url: string): ParcialProducto {
  const slug = url.replace(/[?#].*$/, "").replace(/\/$/, "").split("/").pop() ?? "";
  const v = VINOS.find(([re]) => re.test(slug));
  return v ? { nombre: `Gómez Cruzado ${v[1]}`, tipo: v[2], denominacion: "D.O.Ca. Rioja" } : { nombre: "" };
}

const adaptador: AdaptadorSitio = {
  dominios: ["gomezcruzado.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Un nombre por vino en web y tienda; salían cinco «También te puede interesar» como vinos.",
  rutas: {
    patronFicha: /\/(?:tienda-de-vinos-finos\/(?:magnums|cajas-de-vino)|vinos-de-rioja\/(?:familia-gomez-cruzado-rioja|seleccion-terroir-rioja))\/[a-z0-9_-]+\/?$/,
  },
  evidenciasMin: 0,
  extraerVino: (f) => vinoGomezCruzado(f.url),
  extraerProducto: (p) => vinoGomezCruzado(p.url),
  minimoVinos: 11,
};
export default adaptador;
