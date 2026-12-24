import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const DULCES = /garnatxa-(?:demporda|emporda)|dolc/;

/** Todos salían como tintos: la web no dice el color en la ficha, lo da la categoría de la tienda. */
export function vinoMasLlunes(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: nombre.replace(/[’]/g, "'"),
    tipo: DULCES.test(ruta) ? "dulce" : /encis/.test(ruta) ? "espumoso" : /rosat|cypsela/.test(ruta) ? "rosado" : /blanc|auria|nivia|roja/.test(ruta) ? "blanco" : "tinto",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["masllunes.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Tipo de cada vino por la categoría de la tienda; fuera visitas.",
  rutas: { patronFicha: /\/vins\/[a-z0-9-]+\/?$/, excluir: /\/vins\/(?:tast|visita|regala|historical|vi-o-)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMasLlunes(p.url, p.vino.nombre),
  minimoVinos: 17,
};

export default adaptador;
