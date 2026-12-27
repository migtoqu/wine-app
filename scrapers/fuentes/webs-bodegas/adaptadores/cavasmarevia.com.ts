import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La ficha lo dice: el precio es de la caja de 6 botellas. */
export function vinoMarevia(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: /reserva-brut-chardonnay/.test(ruta) ? nombre.replace(/marevia/i, "Marevia Reserva Brut") : nombre,
    tipo: "espumoso",
    denominacion: "D.O. Cava",
    formato: "Caja de 6 botellas",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["cavasmarevia.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera el pack y el espumoso sin alcohol.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /pack-|zero/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMarevia(p.url, p.vino.nombre),
  minimoVinos: 9,
};

export default adaptador;
