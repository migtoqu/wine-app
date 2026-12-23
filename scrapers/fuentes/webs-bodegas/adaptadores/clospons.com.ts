import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Tienda del grupo Pons (aceites, vinagres…): solo los vinos de Clos Pons y los cavas Flocs. */
export function vinoClosPons(url: string, nombre: string): ParcialProducto {
  const magnum = /1[,.]5 ?l|magnum/i.test(nombre) || /-15-?m?l/.test(url);
  const n = nombre
    .replace(/clos pons|-?colecci[óo]n-?|estuchado|estuche|caja madera|doble magnum|magnum|cava|\b\d+(?:[.,]\d+)? ?(?:ml|l)\b|\b20\d\d\b/gi, " ")
    .replace(/^\s*de\s|\sde\s*$/gi, "").replace(/\s+/g, " ").trim();
  const p: ParcialProducto = /flocs/.test(url)
    ? { nombre: /ros/i.test(url) ? "Flocs Brut Rosé" : "Flocs Brut Reserva", tipo: "espumoso", denominacion: "D.O. Cava" }
    : {
        nombre: `Clos Pons ${n}`,
        tipo: /sisquella|roc-de-foc|blanc|cingles/.test(url) ? "blanco" : /rose/.test(url) ? "rosado" : "tinto",
        denominacion: "D.O. Costers del Segre",
      };
  if (/3l /i.test(nombre)) p.formato = "3 litros";
  else if (magnum) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["clospons.com", "pons1945.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. clospons.com redirige a la tienda del grupo; fuera aceites, vinagres, vermut, lotes y visitas.",
  rutas: {
    patronFicha: /\/products\/(?:clos-?pons|jan-|alges|roc-nu|flocs)[a-z0-9-]*$/,
    excluir: /\/products\/[^?#]*(?:vermut|pack|visita|cajamader|vinagre)|\/products\/(?!clos-?pons|jan-|alges|roc-nu|flocs)/,
  },
  evidenciasMin: 0,
  extraerVino: (f) => vinoClosPons(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoClosPons(p.url, p.vino.nombre),
  minimoVinos: 15,
};
export default adaptador;
