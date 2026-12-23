import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** «Gran Format 1,5L» es el mismo vino en mágnum. La añada es un desplegable: la ficha no tiene una. */
export function vinoOrto(url: string, nombre: string): ParcialProducto {
  const p: ParcialProducto = {
    nombre: nombre.replace(/\s*gran format.*$/i, "").replace(/’/g, "'").trim(),
    tipo: /dolc-|ranci/.test(url) ? "dulce" : /blanc|origen/.test(url) ? "blanco" : /rosat/.test(url) ? "rosado" : "tinto",
    denominacion: "D.O. Montsant",
    anio: null,
  };
  if (/gran-format/.test(url)) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["ortovins.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Los «Gran Format» se juntan con su vino; fuera las cajas de regalo.",
  rutas: { patronFicha: /\/producte\/[a-z0-9-]+\/?$/, excluir: /\/producte\/caixes/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoOrto(p.url, p.vino.nombre),
  minimoVinos: 15,
};
export default adaptador;
