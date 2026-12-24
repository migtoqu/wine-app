import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La tienda nombra los vinos sin su marca («Chardonnay», «Crianza»): la da la carpeta de la URL. Se vende por cajas de 6. */
export function vinoCamposReales(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const marca = /\/gladium\//.test(url) ? "Gladium" : /\/canfora\//.test(url) ? "Cánfora" : "Canforrales";
  const magnum = /magnum/.test(ruta);
  const base = magnum ? "Clásico" : /sin-sulfitos/.test(ruta) ? "Nature Sin Sulfitos" : nombre;
  return {
    nombre: base.startsWith(marca) ? base : `${marca} ${base}`,
    tipo: ruta === "brut" ? "espumoso" : /rosado|semidulce-tempranillo/.test(ruta) ? "rosado" : /airen|chardonnay|blanco|lucia|alma/.test(ruta) ? "blanco" : "tinto",
    denominacion: ruta === "brut" ? "Vino de España" : /nature/.test(ruta) ? "Vino de la Tierra de Castilla" : "D.O. La Mancha",
    formato: ruta === "clasico-magnum" ? "Magnum" : magnum ? "Caja de 6 Magnum" : "Caja de 6 botellas",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegascamposreales.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Nombres con su marca, precio por caja de 6 (salía como de botella) y los Nature en Tierra de Castilla; fuera los surtidos.",
  rutas: { patronFicha: /\/vinos\/(?:canforrales|gladium|canfora)\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCamposReales(p.url, p.vino.nombre),
  minimoVinos: 17,
};

export default adaptador;
