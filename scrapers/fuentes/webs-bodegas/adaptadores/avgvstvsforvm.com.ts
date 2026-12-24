import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

export function vinoAvgvstvs(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const v = /\/avgvstvs-v-/.test(url);
  const p: ParcialProducto = {
    nombre: v ? "Avgvstvs V" : /xarel.*-100\/?$/.test(url) ? "Microvinificación Xarel·lo +100"
      : nombre.replace(/\bmagnum\b|\b(?:19|20)\d\d\b/gi, " ").replace(/\s+/g, " ").trim(),
    tipo: /rosat/.test(url) ? "rosado" : /blanc|chardonnay|xarel|macabeu|malvasia/i.test(url + nombre) ? "blanco" : "tinto",
    denominacion: "D.O. Penedès",
  };
  if (v || /magnum/.test(url)) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["avgvstvsforvm.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Solo las fichas en español; fuera vinagres y aceite Forvm, lotes y la trilogía. Primer Rosat salía como tinto.",
  rutas: {
    patronFicha: /\/es\/producto\/[^/?#]+\/?$/,
    excluir: /\/producto\/(?:forvm-|pack-|lote-|lot-|trilogia|producto-)|\/(?:ca|en|fr)\//,
  },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoAvgvstvs(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 18,
};

export default adaptador;
