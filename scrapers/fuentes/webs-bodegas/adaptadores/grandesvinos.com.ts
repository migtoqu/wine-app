import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Grandes Vinos (Cariñena), con su bodega Idrias (Somontano) y el cava Ramiro II. Fichas en
 * `/vino/<vino>/` (catálogo) y `/producto/<vino>/` (tienda, con precio): las dos describen el mismo
 * vino y se juntan por nombre. Las páginas comerciales («Proveedor de vino ecológico…», «Vino
 * directamente de la bodega para tu negocio») y la sangría no son vinos.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["grandesvinos.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-09. El genérico tomaba páginas comerciales y la sangría por vinos.",
  rutas: {
    patronFicha: /^https:\/\/www\.grandesvinos\.com\/(?:vino|producto)\/[a-z0-9-]+\/?$/,
    excluir: /\/(?:en|fr|de|zh)\/|\/(?:vino|producto)\/[a-z0-9-]*(?:sangria|estuche|lote|pack)[a-z0-9-]*\/?$/,
  },
  fichaHtmlWoo: true,
  minimoVinos: 40,
};
export default adaptador;
