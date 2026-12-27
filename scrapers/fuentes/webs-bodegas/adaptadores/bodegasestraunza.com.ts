import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El título lleva el precio por botella pegado; la tienda vende cajas de 6 o de 12. */
export function vinoEstraunza(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const marca = /blas-de-lezo/.test(ruta) ? "Blas de Lezo" : "Solar de Estraunza";
  const clase = /gran-reserva/.test(ruta) ? "Gran Reserva" : /reserva/.test(ruta) ? "Reserva" : /crianza/.test(ruta) ? "Crianza" : /seleccion/.test(ruta) ? "Selección" : /blanco/.test(ruta) ? "Blanco" : /rosado/.test(ruta) ? "Rosado" : "Tinto Joven";
  return {
    nombre: `${marca} ${clase}`,
    tipo: clase === "Blanco" ? "blanco" : clase === "Rosado" ? "rosado" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    formato: `Caja de ${/reserva|seleccion|solar-estraunza-crianza/.test(ruta) ? 6 : 12} botellas`,
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasestraunza.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera la tienda en inglés, que repite los vinos.",
  rutas: { patronFicha: /\.com\/tienda\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoEstraunza(p.url, p.vino.nombre),
  minimoVinos: 6,
};

export default adaptador;
