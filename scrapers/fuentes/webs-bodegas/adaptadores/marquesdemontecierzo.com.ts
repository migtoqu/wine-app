import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const VINOS: [RegExp, string, string][] = [
  [/^la-dona/, "La Doña de Montecierzo Garnacha", "tinto"],
  [/^blanco-barrica/, "Emergente Blanco Barrica Chardonnay", "blanco"],
  [/^montecierzo-reserva/, "Marqués de Montecierzo Reserva", "tinto"],
  [/merlot-seleccion/, "Montecierzo Merlot Selección", "tinto"],
  [/tiento/, "Emergente Roble", "tinto"],
  [/^marlauro/, "Marlauro 25 Barricas Garnacha", "tinto"],
  [/^emergente-crianza/, "Emergente Crianza", "tinto"],
  [/^montecierzo-rose/, "Montecierzo Rosé Lágrima de Merlot", "rosado"],
  [/rosado/, "Emergente Rosado de Lágrima", "rosado"],
  [/moscatel/, "Emergente Blanco Moscatel", "dulce"],
  [/^emergente-blanco-chardonnay/, "Emergente Blanco Chardonnay", "blanco"],
];

/** El precio «desde» es el de la caja de 3 (de 6 en el roble). */
export function vinoMontecierzo(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const [n, tipo] = VINOS.find(([re]) => re.test(ruta))?.slice(1) as [string, ParcialProducto["tipo"]] ?? [nombre, "tinto"];
  return {
    nombre: n,
    tipo,
    denominacion: "D.O. Navarra",
    formato: /tiento/.test(ruta) ? "Caja de 6 botellas" : /moscatel/.test(ruta) ? "Caja de 3 botellas de 50 cl" : "Caja de 3 botellas",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["marquesdemontecierzo.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Nombres ordenados; fuera la visita y el vermut.",
  rutas: { patronFicha: /\/producto\/[^/]+\/?$/, excluir: /visita|vermu/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMontecierzo(p.url, p.vino.nombre),
  minimoVinos: 10,
};

export default adaptador;
