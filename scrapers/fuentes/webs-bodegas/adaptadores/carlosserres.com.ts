import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Botellas sueltas: las cajas de 6 repiten los mismos vinos. */
export function vinoSerres(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const n = nombre.replace(/^(\d{4}) finca/i, "Carlos Serres $1 Finca");
  return {
    nombre: /espumoso/.test(ruta) ? "Carlos Serres Espumoso de Calidad Brut" : n.replace(/,?\s+125 aniversario/i, " 125 Aniversario"),
    tipo: /espumoso/.test(ruta) ? "espumoso" : /rosado|viura-tempranillo-garnacha/.test(ruta) ? "rosado" : /blanco/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    formato: "75 cl",
    ...(ruta === "125-aniversario" ? { anio: 1970 } : {}),
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["carlosserres.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Fuera cajas, packs y la tienda en inglés.",
  rutas: { patronFicha: /\.com\/producto\/[a-z0-9-]+\/?$/, excluir: /pack|caja|botella-sorpresa/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoSerres(p.url, p.vino.nombre),
  minimoVinos: 11,
};

export default adaptador;
