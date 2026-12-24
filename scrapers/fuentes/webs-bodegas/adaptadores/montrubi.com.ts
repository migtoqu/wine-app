import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const VINOS: Record<string, [string, "blanco" | "tinto" | "rosado" | "espumoso" | "dulce"]> = {
  "gaintus-sumoll-blanc": ["Gaintus Sumoll Blanc", "blanco"], "lancestral-blanc-parellada": ["L'Ancestral Blanc", "espumoso"], "la-peona-esp": ["La Peona", "blanco"],
  "lancestral-1902-rose": ["L'Ancestral Rosé", "espumoso"], "advent-samso": ["Advent Samsó", "dulce"], "gaintus-sobremadurado": ["Gaintus Sobremadurado", "dulce"],
  "gaintus-vertical": ["Gaintus Vertical", "tinto"], "gaintus-radical": ["Gaintus Radical", "tinto"], "gaintus-one-nights-rose": ["Gaintus One Night's Rosé", "rosado"],
  "serres-velles-garnatxa": ["Serres Velles Garnatxa", "tinto"], "serres-velles-macabeu": ["Serres Velles Macabeu", "blanco"], "finca-durona-tinto": ["Durona Tinto", "tinto"],
  "finca-durona-blanco": ["Durona Blanco", "blanco"], "black-de-montrubi": ["Black", "tinto"], "white-de-montrubi": ["White", "blanco"],
};

/** La tienda da la D.O. Penedès en un atributo; los ancestrales y La Peona («vino natural») no lo llevan. */
export function vinoMontRubi(url: string, _nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const v = VINOS[ruta];
  if (!v) return { nombre: "" };
  const p: ParcialProducto = { nombre: v[0], tipo: v[1], denominacion: /ancestral|peona/.test(ruta) ? "Vino de España" : "D.O. Penedès" };
  if (v[1] === "dulce") p.formato = "37,5 cl";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["montrubi.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Fuera packs, cajas de madera, aceite y tarjetas; los dulces son de 37,5 cl.",
  rutas: { patronFicha: /\/tienda-online\/(?:gaintus-|lancestral-|la-peona|advent-|serres-|finca-durona|black-de|white-de)[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMontRubi(p.url, p.vino.nombre),
  minimoVinos: 14,
};

export default adaptador;
