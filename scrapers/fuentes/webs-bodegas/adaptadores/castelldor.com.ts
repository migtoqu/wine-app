import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const VINOS: Record<string, [string, "blanco" | "tinto" | "rosado", string]> = {
  "vi-negre-seleccio-castell-dor": ["Castell d'Or Selecció Trepat", "tinto", "D.O. Conca de Barberà"],
  "vi-blanc-castell-dor-parellada-do-catalunya": ["Castell d'Or Parellada", "blanco", "D.O. Catalunya"],
  "vi-blanc-castell-dor-macabeu-do-tarragona": ["Castell d'Or Macabeu", "blanco", "D.O. Tarragona"],
  "cossetania-vi-negre-cabernet-sauvignon": ["Cossetània Cabernet Sauvignon Merlot", "tinto", "D.O. Penedès"],
  "cossetania-vi-rosat-merlot": ["Cossetània Rosat Merlot", "rosado", "D.O. Penedès"],
  "cossetania-vi-blanc-xarello": ["Cossetània Xarel·lo", "blanco", "D.O. Penedès"],
  "vi-negre-crianca-templer": ["Templer Selecció", "tinto", "D.O. Montsant"],
  "vi-negre-jove-templer": ["Templer Negre Jove", "tinto", "D.O. Montsant"],
  "vi-rosat-trepat-castell-dor": ["Castell d'Or Rosat Trepat", "rosado", "D.O. Conca de Barberà"],
  "vi-blanc-castell-dor": ["Castell d'Or Xarel·lo", "blanco", "D.O. Penedès"],
  "vi-negre-crianca-priorat-esplugen": ["Esplugen Criança", "tinto", "D.O.Ca. Priorat"],
  "vi-negre-castell-dor": ["Castell d'Or Garnatxa Negra", "tinto", "D.O. Terra Alta"],
  "vi-negre-doconcadebarbera": ["Castell d'Or Trepat", "tinto", "D.O. Conca de Barberà"],
  "vi-blanc-garnatxa-blanca-castell-dor": ["Castell d'Or Garnatxa Blanca", "blanco", "D.O. Terra Alta"],
};
const MARCA = /castell d.or|cossetània|cabaret|flama d.or/i;

/** «Cava Brut Rosat Castell d'Or» → «Castell d'Or Cava Brut Rosat»: la marca delante, como en las tiendas. */
export function vinoCastellDor(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const v = VINOS[ruta];
  if (v) return { nombre: v[0], tipo: v[1], denominacion: v[2] };
  const n = nombre.replace(/[’´]/g, "'");
  const marca = n.match(MARCA)?.[0] ?? "Castell d'Or";
  const resto = n.replace(MARCA, " ").replace(/\bcava\b/i, " ").replace(/\borganic\b/i, "Orgànic").replace(/\s+/g, " ").trim();
  return { nombre: `${marca} Cava ${resto}`, tipo: "espumoso", denominacion: "D.O. Cava" };
}

const adaptador: AdaptadorSitio = {
  dominios: ["castelldor.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Faltaban los vinos tranquilos, cada uno con la D.O. de su ficha; fuera packs, estuches y sin alcohol.",
  rutas: { patronFicha: /\/producte\/(?:vi-|cava-|cossetania-)[a-z0-9-]+\/?$/, excluir: /sparkling|cava-cabaret-estoig/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCastellDor(p.url, p.vino.nombre),
  minimoVinos: 38,
};

export default adaptador;
