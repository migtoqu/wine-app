import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La «calificación» de la ficha manda: Albaicín, Infanto y Alfaraz, La Mancha; D'Gigantes, Castilla; el resto, sin D.O. */
export function vinoCarmen(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const mancha = /^(?:albaicin|abaicin|infanto|alfaraz|syrah)/.test(ruta);
  return {
    nombre: /^abaicin/.test(ruta) ? "Albaicín Verdejo-Sauvignon Blanc" : nombre.replace(/\s+–\s+/, " ").replace(/^(\S+) D[’']Gigantes$/, "D'Gigantes $1"),
    tipo: /alfaraz/.test(ruta) ? "espumoso" : /mistela/.test(ruta) ? "dulce" : /rosado/.test(ruta) ? "rosado" : /infanto|tempranillo|syrah/.test(ruta) ? "tinto" : "blanco",
    denominacion: mancha ? "D.O. La Mancha" : /gigantes/.test(ruta) ? "Vino de la Tierra de Castilla" : "Vino de España",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["vinicoladelcarmen.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Cardenio, Carmen y la mistela salían como La Mancha; fuera el vermut.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /vermut/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCarmen(p.url, p.vino.nombre),
  minimoVinos: 17,
};

export default adaptador;
