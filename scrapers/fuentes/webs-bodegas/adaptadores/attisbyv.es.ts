import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Attis y Xión son Rías Baixas; Sangarida, Bierzo; la gama Sitta es la única cuya ficha no lleva D.O. */
export function vinoAttis(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const bierzo = /morredero|pico-tuerto|sangarida|guiana|yegua/.test(ruta);
  const sitta = /^sitta/.test(ruta);
  const n = nombre.replace(/\s+–\s+/, " ");
  return {
    nombre: /^(?:genio|estereo|nana)/.test(ruta) ? `Attis ${n}` : bierzo && !/sangarida/.test(ruta) ? `Sangarida ${n}` : n,
    tipo: /pereiras|dulcenana/.test(ruta) ? "dulce" : /rosado/.test(ruta) ? "rosado"
      : /morredero|pico-tuerto|mencia|tinto|pedral|espadeiro|souson|brancellao|molinero/.test(ruta) ? "tinto" : "blanco",
    denominacion: bierzo ? "D.O. Bierzo" : sitta ? "Vino de España" : "D.O. Rías Baixas",
    // El precio «desde» es el de la botella normal, no el de la mágnum.
    formato: "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["attisbyv.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Faltaban los tintos de Rías Baixas y la gama Sitta; fuera conservas y estuches.",
  rutas: { patronFicha: /\/producto\/[a-z0-9_-]+\/?$/, excluir: /\/producto\/(?:conoce-|estuche|zamburinas|mejillones|sardinas|sangarida-los)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoAttis(p.url, p.vino.nombre),
  minimoVinos: 26,
};

export default adaptador;
