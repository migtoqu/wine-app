import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los tranquilos son D.O. Penedès (su categoría lo dice); los espumosos son Corpinnat, que no es una D.O. */
export function vinoTorello(url: string, nombre: string, categorias: string[]): ParcialProducto {
  const magnum = /magnum/i.test(`${url} ${nombre}`);
  const n = nombre.replace(/\b(?:magnum|20\d\d|\d\d\/\d\d\/\d\d)\b/gi, " ").replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const tranquilo = categorias.some((c) => /pened/i.test(c));
  const p: ParcialProducto = { nombre: /3-anyades/.test(url) ? "Torelló 3 Anyades Brut Nature" : /torell[óo]/i.test(n) ? n : `Torelló ${n}` };
  if (tranquilo) {
    p.denominacion = "D.O. Penedès";
    p.tipo = /raimonda/.test(url) ? "tinto" : /rosa-dabril|petjades/.test(url) ? "rosado" : "blanco";
  } else {
    p.denominacion = "Vino de España";
    p.tipo = "espumoso";
  }
  if (magnum) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["torello.com"],
  version: 2,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Los espumosos (Corpinnat) salían como D.O. Penedès; fuera aceite, visitas, estuches y vales.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:regala|oli-|caixa|estoig|xec|cheque|tradicional-brut-nature-raimonda)|\/(?:es|en)\// },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoTorello(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 19,
};
export default adaptador;
