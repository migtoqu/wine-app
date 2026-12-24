import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Cada vino tiene dos fichas: la botella («…-bot», «…-botella») y la caja de 6 (la misma ruta sin sufijo). */
export function vinoLaus(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const magnum = /magnum/.test(url);
  const p: ParcialProducto = {
    nombre: magnum ? "LAUS Crianza" : nombre,
    tipo: /rosado/.test(url) ? "rosado" : /blanco|chardonnay|cero/.test(url) ? "blanco" : "tinto",
    denominacion: /cero/.test(url) ? "Vino de España" : "D.O. Somontano",
  };
  if (/blum/.test(url)) delete p.denominacion;
  if (magnum) p.formato = "Magnum";
  else if (!/-bot(?:ella)?\/?$/.test(url)) p.formato = "Caja de 6 botellas";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegalaus.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Las cajas de 6 salían como botella; fuera estuches, maletines y regalos.",
  rutas: { patronFicha: /\/producto\/(?:laus-|blum-by-laus-|cero-laus)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoLaus(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 10,
};

export default adaptador;
