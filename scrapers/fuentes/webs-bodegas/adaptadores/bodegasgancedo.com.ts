import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los formatos (magnum, 50 cl) van en el título. */
export function vinoGancedo(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const n = nombre.replace(/\s*magnum.*$/i, "").replace(/\s*0[.,]5\s?l$/i, "").replace(/Val de Paxariñas /i, "").replace(/^Herencia del Capricho/i, "Herencia Godello");
  return {
    // El magnum es el mismo vino que la botella: «Xestal» y «Xestal Mencía».
    nombre: /^(?:xestal|gancedo|ucedo)$/i.test(n) ? `${n} Mencía` : n,
    tipo: /higuera/.test(ruta) ? "dulce" : /rosado/.test(ruta) ? "rosado" : /capricho|godello/.test(ruta) ? "blanco" : "tinto",
    ...(/higuera/.test(ruta) ? {} : { denominacion: "D.O. Bierzo" }),
    formato: /magnum/.test(ruta) ? "Magnum" : /higuera/.test(ruta) ? "50 cl" : "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasgancedo.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera el aceite.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /aceite/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoGancedo(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
