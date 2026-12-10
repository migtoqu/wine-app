import type { AdaptadorSitio } from "./tipos.ts";

/** Castillo de Monjardín (Villamayor de Monjardín, D.O. Navarra). Fichas en `/producto/<vino>/`. */
const adaptador: AdaptadorSitio = {
  dominios: ["monjardin.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. «/producto/barrica/» es una página de experiencia, no un vino.",
  rutas: {
    patronFicha: /^https:\/\/www\.monjardin\.es\/producto\/[a-z0-9-]+\/?$/,
    excluir: /\/producto\/barrica\/?$/,
  },
  minimoVinos: 15,
};
export default adaptador;
