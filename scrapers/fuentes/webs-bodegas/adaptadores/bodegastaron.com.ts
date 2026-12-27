import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Todo Rioja; el tipo, por ficha. */
export function vinoTaron(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre,
    tipo: /rosado/.test(ruta) ? "rosado" : /blanco|patiens|sirena/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegastaron.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Fuera visitas y el pack de Joseba Beloki.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:pack|visita)/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoTaron(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
