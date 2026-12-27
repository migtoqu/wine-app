import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El precio «desde» es el de la botella de 75 cl. */
export function vinoResalte(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: /^essences/.test(ruta) ? `Resalte ${nombre}` : nombre,
    tipo: /albor/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O. Ribera del Duero",
    formato: "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["resalte.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Tipo por ficha.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoResalte(p.url, p.vino.nombre),
  minimoVinos: 6,
};

export default adaptador;
