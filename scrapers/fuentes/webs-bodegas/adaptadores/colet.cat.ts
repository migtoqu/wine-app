import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Clàssic Penedès: la ficha dice «100% D.O. Penedès» salvo en Colet Navazos y La Palanca. */
export function vinoColet(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const anio = nombre.match(/\b(20\d{2})\b/)?.[1];
  const n = nombre.replace(/\s*\b20\d{2}\b/, "").trim();
  return {
    // «Vatua!» llega cortado por la exclamación.
    nombre: /^vatua/.test(ruta) ? `Colet Vatua ${/rose/.test(ruta) ? "Rosé " : ""}Brut Nature` : /^colet/i.test(n) ? n : `Colet ${n}`,
    tipo: /hypomone/.test(ruta) ? "blanco" : "espumoso",
    ...(/navazos|palanca/.test(ruta) ? {} : { denominacion: "D.O. Penedès" }),
    formato: /hypomone/.test(ruta) ? "50 cl" : "75 cl",
    ...(anio ? { anio: Number(anio) } : {}),
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["colet.cat"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Hypomoné es un blanco tranquilo de 50 cl.",
  rutas: { patronFicha: /\/producte\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoColet(p.url, p.vino.nombre),
  minimoVinos: 14,
};

export default adaptador;
