import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const NOMBRES: Record<string, string> = {
  "tinto-solana-2025": "Solana de Ramírez Tinto", "rosado-solana-2024": "Solana de Ramírez Rosado", "blanco-solana-2025": "Solana de Ramírez Blanco",
  "blanco-semidulce-capricho-de-valvanera-2025": "Capricho de Valvanera Blanco Semidulce", "valsarte-blanco-fermentado-en-barrica": "Valsarte Blanco Fermentado en Barrica",
  "crianza-clasico-2021": "Valsarte Crianza Clásico", "crianza-clasico-valsarte-375cl": "Valsarte Crianza Clásico", "crianza-superior-seleccion-2020": "Valsarte Crianza Selección",
  "magnum-crianza-2020": "Valsarte Crianza Selección", "vino-de-autor-2020": "Valsarte Vendimia Seleccionada", "pezon-negro-2020": "Pezón Negro",
  "reserva-2013-medalla-de-oro": "Valsarte Reserva", "reserva-2016": "Valsarte Reserva", "magnum-reserva-2013": "Valsarte Reserva",
  "gran-reserva-2010": "Valsarte Gran Reserva", "magnum-gran-reserva-2010": "Valsarte Gran Reserva",
  "joven-farolero": "Farolero Joven", "blanco-farolero": "Farolero Blanco", "rosado-farolero": "Farolero Rosado", "crianza-farolero": "Farolero Senior", "farolero-de-autor": "Farolero de Autor",
  "brick-5-l-farolero-joven": "Farolero Joven", "brick-5-l-farolero-blanco": "Farolero Blanco", "brick-15l-farolero-joven": "Farolero Joven",
  "brick-15l-farolero-blanco": "Farolero Blanco", "brick-15l-farolero-rosado": "Farolero Rosado",
};

/** Farolero es la marca de vino de mesa de la casa. */
export function vinoValsarte(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: NOMBRES[ruta] ?? nombre,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco/.test(ruta) ? "blanco" : "tinto",
    denominacion: /farolero/.test(ruta) ? "Vino de España" : "D.O.Ca. Rioja",
  };
  if (/^magnum/.test(ruta)) p.formato = "Magnum";
  else if (/brick-5/.test(ruta)) p.formato = "5 litros";
  else if (/brick-15/.test(ruta)) p.formato = "15 litros";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["valsarte.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Nombres sin marca («Reserva 2016»); los mágnum, la media botella y los bricks van con su vino; Farolero es vino de mesa.",
  rutas: { patronFicha: /^https?:\/\/[^/]+\/(?:vino-(?:tinto|blanco|rosado)-rioja\/)?[a-z0-9-]*(?:farolero|solana|valsarte|crianza|reserva|autor|pezon|valvanera)[a-z0-9-]*\/?$/, excluir: /pack-/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoValsarte(p.url, p.vino.nombre),
  minimoVinos: 14,
};

export default adaptador;
