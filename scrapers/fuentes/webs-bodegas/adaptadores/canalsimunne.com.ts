import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const TRANQUILOS: Record<string, [string, "blanco" | "tinto" | "rosado"]> = {
  "jasmin-cat-2026": ["Jasmin", "blanco"], "xarelo-vermell": ["Canals & Munné Xarel·lo Vermell", "blanco"], "gran-blanc-princeps": ["Gran Blanc Prínceps", "blanco"],
  "noir-princeps": ["Noir Prínceps", "tinto"], "rose-princeps": ["Rose Prínceps", "rosado"], "gran-princeps": ["Gran Prínceps", "tinto"],
  "blanc-princeps-muscat": ["Blanc Prínceps Muscat", "blanco"], "priorat-negre-reserva-2016": ["Priorat Negre Reserva", "tinto"],
};
const CAVAS: Record<string, string> = {
  "insuperable-semi-cat": "Insuperable Semi Seco", "insuperable-brut-nature": "Insuperable Brut Nature", "insuperable-dolc": "Insuperable Dulce", "insuperable-brut": "Insuperable Brut",
  "x-10-cat-novetat-2021": "X-10", "ice-sweet-white": "Ice Sweet White", "pride-brut-gran-reserva": "Pride Brut Gran Reserva", "lola-ice-sweet": "Lola Ice Sweet",
  "lola-rose-pinot-noir-semi-sec": "Lola Rosé Pinot Noir Semi Seco", "lola-rose-pinot-noir-brut": "Lola Rosé Pinot Noir Brut", "1915-by-cm": "1915 by C&M",
  "reserva-de-lavi": "Reserva de l'Avi", "gran-duc-gran-reserva-2017": "Gran Duc Gran Reserva",
};

/** La tienda mete avisos («Novetat 2026», «Recomanat») en los nombres: se dan por la URL de cada ficha. */
export function vinoCanalsMunne(url: string, _nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const t = TRANQUILOS[ruta];
  if (t) return { nombre: t[0], tipo: t[1], denominacion: /priorat/.test(ruta) ? "D.O.Ca. Priorat" : "D.O. Penedès" };
  const adn = /^adn-/.test(ruta);
  const p: ParcialProducto = { nombre: adn ? "ADN Canals Brut Nature Gran Reserva" : CAVAS[ruta] ?? "", tipo: "espumoso", denominacion: "D.O. Cava" };
  if (ruta === "1915-by-cm" || adn) p.anio = null;
  if (/jeroboam/.test(ruta)) p.formato = "3 litros";
  else if (/mitja/.test(ruta)) p.formato = "37,5 cl";
  else if (/magnum/.test(ruta)) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["canalsimunne.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Los cavas salían como blancos o rosados de Penedès; el Priorat, a su D.O.; fuera lotes, vinagres, licores y copas.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:lot-|insuperable-sense|vinagre|1-copa|llevataps|tap-|maleta|marc-|licor)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCanalsMunne(p.url, p.vino.nombre),
  minimoVinos: 20,
};

export default adaptador;
