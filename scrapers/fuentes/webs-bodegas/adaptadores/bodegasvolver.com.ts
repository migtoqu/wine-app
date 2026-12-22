import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas Volver (Alicante, La Mancha, Almansa y V.T. Castilla). Fichas en `/nuestros-vinos/<vino>/`;
 * `/grupos-de-vinos/` y `/vinos/` son listados. «+ De 50» se escribe con un símbolo que el genérico
 * corta («+) De 50»): es «Más de 50».
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bodegasvolver.com"],
  version: 3,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Solo /nuestros-vinos/; fuera los grupos de vinos y el listado.",
  rutas: { patronFicha: /^https:\/\/bodegasvolver\.com\/nuestros-vinos\/[a-z0-9-]+\/?$/ },
  extraerVino: (f) => {
    if (/\/mas-de-50\/?$/.test(f.url)) return { nombre: "Más de 50" };
    // Toda la gama Paso a Paso es V.T. Castilla; la ficha del Macabeo Verdejo no lo repite.
    if (/\/paso-a-paso-/.test(f.url)) return { denominacion: "Vino de la Tierra de Castilla" };
    // La ficha no dice el color: «maloláctica» y «taninos», y toda la gama Almansa es tinta.
    if (/\/la-quinta-de-rafa\/?$/.test(f.url)) return { tipo: "tinto" };
    return null;
  },
  minimoVinos: 18,
};
export default adaptador;
