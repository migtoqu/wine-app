import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Vende cajas de 3 botellas (de 6 el blanc de noir, de 4 La Garra); solo +dQUINCE va suelto. */
export function vinoPiedemonte(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: `Piedemonte ${nombre.replace(/\s+–\s+/, " ")}`,
    ...(ruta === "under9" ? {} : {
      tipo: /moscatel/.test(ruta) ? "dulce" as const : /blanc|chardonnay/.test(ruta) ? "blanco" as const : /^rosado/.test(ruta) ? "rosado" as const : "tinto" as const,
      denominacion: "D.O. Navarra",
    }),
    formato: ruta === "dquince" ? "1 botella" : `Caja de ${/blanc-de-noir/.test(ruta) ? 6 : /garra/.test(ruta) ? 4 : 3} botellas`,
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["piedemonte.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. El precio es de la caja; nombres con la marca delante; fuera visitas.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /experiencia|reserva-prueba/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoPiedemonte(p.url, p.vino.nombre),
  minimoVinos: 15,
};

export default adaptador;
