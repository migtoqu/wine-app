import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

export function vinoCarchelo(url: string, nombre: string): ParcialProducto {
  const p: ParcialProducto = {
    nombre: /extenso/.test(url) ? "Extenso" : nombre,
    tipo: /rosado/.test(url) ? "rosado" : /blanco|orange/.test(url) ? "blanco" : "tinto",
  };
  // Vina Maris (crianza submarina) no lleva D.O. en su ficha.
  if (!/vina-maris/.test(url)) p.denominacion = "D.O. Jumilla";
  if (/extenso/.test(url)) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["carchelo.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Fuera packs, vermut, estuches y experiencias; Extenso solo se vende en mágnum.",
  rutas: { patronFicha: /\/producto\/(?:vino-|carchelo-)[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:vinos-veganos-pack|pack-)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCarchelo(p.url, p.vino.nombre),
  minimoVinos: 14,
};

export default adaptador;
