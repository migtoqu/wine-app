import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los espumosos son Corpinnat, que no es una D.O. */
export function vinoMasCandi(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const espumoso = /^(?:tort|mas-candi-brut|indomable|prohibit|segunyola)/.test(ruta);
  return {
    nombre: nombre.replace(/\s+–\s+/, " "),
    tipo: espumoso ? "espumoso" : /pecat/.test(ruta) ? "dulce" : /rosat/.test(ruta) ? "rosado" : /negre|sol-sol|forques/.test(ruta) ? "tinto" : "blanco",
    denominacion: espumoso ? "Vino de España" : "D.O. Penedès",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["cellermascandi.com", "mascandi.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. La web enlazada redirige a cellermascandi.com. Fuera la ficha de prueba de 999 €.",
  rutas: { patronFicha: /\/producte\/[^/]+\/?$/, excluir: /\/producte\/brut-nature\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMasCandi(p.url, p.vino.nombre),
  minimoVinos: 13,
};

export default adaptador;
