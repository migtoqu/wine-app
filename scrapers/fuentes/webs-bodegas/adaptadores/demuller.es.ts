import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const NOMBRES: Record<string, string> = {
  "muscat-seco": "De Muller Muscat", "vino-tinto-merlot": "De Muller Merlot", "tinto-cabernet-sauvignon": "De Muller Cabernet Sauvignon",
  "tinto-syrah": "De Muller Syrah", "blanco-chardonnay": "De Muller Chardonnay", "vino-rosado-solimar": "De Muller Solimar Rosado",
  "vino-blanco-solimar": "De Muller Solimar Blanco", "vino-tinto-solimar": "De Muller Solimar Tinto", "vino-tinto-reserva-porpores": "Porpores Reserva",
  "vino-espumoso-reina-violant": "Reina Violant", "pinot-noir-brut-nature": "Trilogía Pinot Noir Brut Nature", "chardonnay-brut-nature": "Trilogía Chardonnay Brut Nature",
  "ancestral-macabeo": "De Muller Ancestral Macabeo", "pet-nat-muscat": "De Muller Pet Nat Muscat", "rancio-seco": "De Muller Rancio Seco",
  "moscatel-oro": "De Muller Moscatel Oro", "moscatel-anejo": "De Muller Moscatel Añejo", "vino-de-misa-dulce-superior": "De Muller Vino de Misa Dulce Superior",
};

/** La web da la D.O. por gama: Priorat, vinos y espumosos de Tarragona. Los de licor, rancios y la colección Terroir no la dicen. */
export function vinoDeMuller(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = { nombre: NOMBRES[ruta] ?? nombre };
  if (/aureo|rancio|moscatel|misa/.test(ruta)) {
    // 1954 es el año de la solera.
    return { ...p, ...(/aureo/.test(ruta) ? { anio: null } : {}), tipo: /seco/.test(ruta) ? "generoso" : "dulce" };
  }
  const espumoso = /brut-nature|pet-nat|ancestral|reina-violant/.test(ruta);
  p.tipo = espumoso ? "espumoso" : /rosado/.test(ruta) ? "rosado" : /muscat|chardonnay|blanco|granitic/.test(ruta) ? "blanco" : "tinto";
  if (/solitaria|cabalo|pusses|legitim/.test(ruta)) p.denominacion = "D.O.Ca. Priorat";
  else if (!/granitic|cresta/.test(ruta)) p.denominacion = "D.O. Tarragona";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["demuller.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Los vinos y espumosos de Tarragona salían como Priorat; fuera vermuts, ginebra y packs.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:pack|vermouth|giniris|vino-tinto-merlot-old)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoDeMuller(p.url, p.vino.nombre),
  minimoVinos: 26,
};

export default adaptador;
