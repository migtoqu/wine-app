import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Cada ficha dice «D.O.: Yecla»; el Bellum es un dulce de 50 cl. */
export function vinoBarahonda(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: /candelas/.test(ruta) ? "Barahonda 100 Candelas" : nombre.replace(/\s*magnum.*$/i, "").replace(/[“”"]/g, ""),
    tipo: /bellum/.test(ruta) ? "dulce" : /rosado/.test(ruta) ? "rosado" : /blanco|macabeo/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O. Yecla",
    formato: /magnum|1,5\s?l/i.test(nombre) ? "Magnum" : /bellum/.test(ruta) ? "50 cl" : "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["barahonda.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera el vino sin alcohol.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /lessiscool/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoBarahonda(p.url, p.vino.nombre),
  minimoVinos: 20,
};

export default adaptador;
