import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La ficha no da la D.O.: no se afirma ninguna. */
export function vinoClosAgon(url: string, nombre: string): ParcialProducto {
  const n = nombre.replace(/[’]/g, "'");
  return {
    nombre: /viognier/.test(url) ? "Clos d'Agon Viognier" : /mas-palet/.test(url) ? "Clos d'Agon Mas Palet Syrah" : /seleccion-especial/.test(url) ? "Clos d'Agon Selección Especial" : n,
    tipo: /rosado|rose/.test(url) ? "rosado" : /blanco|viognier/.test(url) ? "blanco" : "tinto",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["closdagon.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Fuera cestas, packs, aceites y accesorios.",
  rutas: { patronFicha: /\/producto\/(?:valmana-|amic-|amant-|clos-dagon-|viognier)[a-z0-9-]*\/?$/, excluir: /oferta/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoClosAgon(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
