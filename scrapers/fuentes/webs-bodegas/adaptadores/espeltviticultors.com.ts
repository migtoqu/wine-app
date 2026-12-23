import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Nombres sin marca («Terres Negres 2022»); el mágnum es el mismo vino en otro formato. */
export function vinoEspelt(url: string, nombre: string): ParcialProducto {
  const magnum = /magnum/i.test(`${url} ${nombre}`);
  const n = nombre.replace(/\s*[–-]\s*1,5 ?L.*$/i, "").replace(/\b(?:magnum|20\d\d)\b/gi, " ").replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const p: ParcialProducto = { nombre: /espelt/i.test(n) ? n : `Espelt ${n}` };
  if (/cap-de-creus/.test(url)) p.tipo = "espumoso";
  else {
    p.tipo = /airam/.test(url) ? "dulce" : /vella|tudela|quinze|lledoner-roig|pardells/.test(url) ? "blanco" : "tinto";
    p.denominacion = "D.O. Empordà";
  }
  if (magnum) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["espeltviticultors.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Lledoner Roig es blanco; el Escumós no lleva D.O. en la web; fuera lotes, visitas y tarjetas regalo.",
  rutas: { patronFicha: /\/producte\/[a-z0-9-]+\/?$/, excluir: /\/producte\/(?:lot-|regala|posta|reserva|visita|verema)|\/(?:es|en)\// },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoEspelt(p.url, p.vino.nombre),
  minimoVinos: 10,
};
export default adaptador;
