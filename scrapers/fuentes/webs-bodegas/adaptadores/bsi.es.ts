import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas San Isidro, BSI (Jumilla). Fichas en `/vinos/<marca>/<vino>/` y Lácrima Christi en su propia
 * página; `/vinos/<marca>/` son portadas de marca. El menú pone «D.O.P. JUMILLA» (en mayúsculas, que
 * el genérico no siempre lee) sobre Gémina, Numun, Sabatacha y Lácrima Christi; Celia va aparte como
 * «Varietales», sin D.O. Lácrima Christi es un «Tinto Dulce Natural».
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bsi.es"],
  version: 1,
  modo: "completa",
  fichaHtmlWp: true,
  notas: "Cobertura 2026-12-10. Fuera las portadas de marca y la sangría; D.O.P. Jumilla salvo Celia (varietales); Lácrima Christi dulce.",
  rutas: {
    listados: ["/vinos/"],
    patronFicha: /^https?:\/\/www\.bsi\.es\/vinos\/(?:(?:gemina|numun|sabatacha|celia)\/[a-z0-9-]+|lacrima-christi)\/?$/,
  },
  evidenciasMin: 1,
  extraerVino: (f) => ({
    ...(/\/celia\//.test(f.url) ? {} : { denominacion: "D.O. Jumilla" }),
    ...(/dulce natural/i.test(f.texto) ? { tipo: "dulce" as const } : {}),
  }),
  minimoVinos: 18,
};
export default adaptador;
