import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El precio «desde» de Crianza y Reserva es el de la botella de 50 cl; el Verdejo es de Rueda. */
export function vinoLan(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: /gran-reserva/.test(ruta) ? "LAN Gran Reserva" : nombre,
    tipo: /verdejo/.test(ruta) ? "blanco" : /rosado/.test(ruta) ? "rosado" : "tinto",
    denominacion: /verdejo/.test(ruta) ? "D.O. Rueda" : "D.O.Ca. Rioja",
    formato: /^lan-(?:crianza|reserva)$/.test(ruta) ? "50 cl" : "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegaslan.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. El verdejo, a Rueda; fuera la tienda en inglés y el pack.",
  rutas: { patronFicha: /\.com\/tienda\/lan-[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoLan(p.url, p.vino.nombre),
  minimoVinos: 8,
};

export default adaptador;
