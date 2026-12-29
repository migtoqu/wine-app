import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La web enlazada (tritium.es) redirige a bodegastritium.com. */
export function vinoTritium(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegastritium.com", "tritium.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Solo los nueve vinos: el resto de la tienda son packs.",
  rutas: { patronFicha: /\/tienda\/tritium-[a-z-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoTritium(p.url, p.vino.nombre),
  minimoVinos: 8,
};

export default adaptador;
