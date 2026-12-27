import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El precio es el de una botella: los formatos de caja son informativos. */
export function vinoBalbas(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: /^(?:alitus|ancestral|ritus|la-retama|le-bijou)/.test(ruta) ? `Balbás ${nombre}` : nombre,
    tipo: /rosado|rose/.test(ruta) ? "rosado" : /verdejo|retama/.test(ruta) ? "blanco" : "tinto",
    denominacion: /verdejo/.test(ruta) ? "D.O. Rueda" : "D.O. Ribera del Duero",
    formato: "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["balbas.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. El verdejo, a Rueda; fuera catas y estuches.",
  rutas: { patronFicha: /\/e-shop-balbas\/[a-z0-9-]+\/?$/, excluir: /cata-|estuche/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoBalbas(p.url, p.vino.nombre),
  minimoVinos: 11,
};

export default adaptador;
