import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los «packs» repiten los mismos vinos por caja. */
export function vinoBagordi(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const sinMarca = /^(?:joven-sin|blanco-garnacha)/.test(ruta);
  return {
    nombre: sinMarca ? `Bagordi ${nombre}` : nombre,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    formato: "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bagordi.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Fuera cajas, visitas, aceite y la tienda en inglés.",
  rutas: { patronFicha: /\.com\/producto\/(?:bagordi|navardia|oiasso|joven|blanco)[a-z0-9-]*\/?$/, excluir: /txapela|aceite/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoBagordi(p.url, p.vino.nombre),
  minimoVinos: 19,
};

export default adaptador;
