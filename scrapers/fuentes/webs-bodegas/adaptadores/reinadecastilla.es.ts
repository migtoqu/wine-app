import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Todo blanco de Rueda salvo el frizzante, que la tienda deja fuera de «Denominación de origen». */
export function vinoReinaCastilla(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const magnum = /magnum/.test(url);
  const frizzante = /principe/.test(url);
  const p: ParcialProducto = {
    nombre: frizzante ? "El Príncipe Frizzante"
      : /reina-de-castilla-magnum/.test(url) ? "Reina de Castilla Verdejo"
      : /cuvee-9-meses/.test(url) ? "Reina de Castilla Selección Cuvée"
      : nombre.replace(/\s*magnum\b/i, "").replace(/^bufon/i, "Bufón").trim(),
    tipo: "blanco",
    denominacion: frizzante ? "Vino de España" : "D.O. Rueda",
  };
  if (magnum) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["reinadecastilla.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Mágnum con su vino; fuera packs y bag in box.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:pack-|bag-)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoReinaCastilla(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 22,
};

export default adaptador;
