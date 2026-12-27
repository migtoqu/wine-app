import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La opción más barata es la caja de 3 botellas. */
export function vinoRamirezPiscina(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: /gran-reserva/.test(ruta) ? "Santa María de la Piscina Gran Reserva" : `Ramírez de la Piscina ${nombre}`,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    formato: "Caja de 3 botellas",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["ramirezdelapiscina.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera las cajas degustación.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /degustacion/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoRamirezPiscina(p.url, p.vino.nombre),
  minimoVinos: 8,
};

export default adaptador;
