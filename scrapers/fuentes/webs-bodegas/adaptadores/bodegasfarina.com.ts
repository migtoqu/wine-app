import type { AdaptadorSitio } from "./tipos.ts";

/** La web y la tienda escriben distinto el mismo vino: manda el nombre de la web. */
export function nombreFarina(nombre: string): string {
  return nombre
    .replace(/^pr[i1]mero(?:\s+20\d{2})?$/i, "Primero")
    .replace(/^(Colegiata Blanco)\s+Malvas[ií]a$/i, "$1")
    .replace(/^(Colegiata (?:Tinto|Rosado))\s+Tempranillo$/i, "$1")
    .replace(/^(Val de Reyes Blanco)\s+Semidulce$/i, "$1")
    .replace(/^(Val de Reyes Tinto)\s+Dulce$/i, "$1")
    .trim();
}

/** Val de Reyes, Cocktail y Águedas son V.T. Castilla y León; el resto, D.O. Toro. */
export function denominacionFarina(url: string): string {
  return /\/(?:val-de-reyes|cocktail|aguedas)/.test(url) ? "Vino de la Tierra de Castilla y León" : "D.O. Toro";
}

export function tipoFarina(url: string): "dulce" | "blanco" | "rosado" | "tinto" {
  if (/\/(?:val-de-reyes|cocktail)/.test(url)) return "dulce";
  if (/\/aguedas|blanco|malvasia/.test(url)) return "blanco";
  return /rosado/.test(url) ? "rosado" : "tinto";
}

/**
 * Fariña (Toro). Dos sitios con los mismos vinos: `www./es/vinos/<vino>-vN` (fichas) y
 * `tienda./vino/<vino>/` (WooCommerce, con precio; todo cuelga de `/vino/`, también visitas y
 * sacacorchos). El h1 de la tienda es «Inicio - Tienda» y la D.O. a veces solo va en «Región».
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegasfarina.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-22. Un nombre por vino entre web y tienda; fuera obsequios, packs, visitas, estuches y mosto.",
  fichaHtmlWoo: true,
  rutas: {
    listados: ["/es/vinos"],
    patronFicha:
      /^https:\/\/(?:www\.bodegasfarina\.com\/es\/vinos\/[a-z0-9-]+-v\d+|tienda\.bodegasfarina\.com\/vino\/[a-z0-9-]+)\/?$/,
    excluir: /obsequio|mosto|\/vino\/(?:[a-z0-9-]*(?:visita|pack|estuche|enfriador|sacacorchos))/,
  },
  evidenciasMin: 0,
  extraerVino: (f) => ({ nombre: nombreFarina(f.vino.nombre), tipo: tipoFarina(f.url), denominacion: denominacionFarina(f.url) }),
  minimoVinos: 18,
};
export default adaptador;
