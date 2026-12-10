import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Freixenet (Sant Sadurní d'Anoia). Fichas en `/es/es/producto/<vino>/`. Las migas dicen la gama:
 * «Cavas » …» es espumoso de la D.O. Cava aunque la ficha no lo repita (Cordón Negro, Carta Nevada,
 * Malvasía, Trepat). Fuera Italian Rosé (espumoso italiano) y Solare (bebida aromatizada).
 */
const adaptador: AdaptadorSitio = {
  dominios: ["freixenet.com", "freixenet.es"],
  version: 1,
  modo: "completa",
  fichaHtmlWp: true,
  notas: "Cobertura 2026-12-10. Cavas por las migas (espumoso, D.O. Cava); fuera Italian Rosé y Solare; solo /es/es/.",
  rutas: {
    patronFicha: /^https:\/\/freixenet\.com\/es\/es\/producto\/[a-z0-9-]+\/?$/,
    excluir: /\/producto\/(?:italian-rose|solare)\/?$/,
  },
  extraerVino: (f) =>
    /Cavas\s*»/.test(f.$.root().text()) ? { tipo: "espumoso", denominacion: "D.O. Cava" } : null,
  minimoVinos: 15,
};
export default adaptador;
