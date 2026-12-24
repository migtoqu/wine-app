import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** D.O. de cada ficha: los dos tintos de Peñafiel son Ribera; los frizzantes y 1985 no dicen ninguna. */
export function vinoDiezSiglos(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: nombre.replace(/verdejo 100% l[ií]as/i, "Verdejo sobre Lías").replace(/\s*100%\s*/, " ").replace(/\s+–\s+Gran Vino.*$/i, "").trim(),
    tipo: /aniago|crianza|peribanez/.test(ruta) ? "tinto" : /rosado/.test(ruta) ? "rosado" : "blanco",
  };
  if (/aniago|crianza/.test(ruta)) p.denominacion = "D.O. Ribera del Duero";
  else if (!/canto-5|frizze|1985/.test(ruta)) p.denominacion = "D.O. Rueda";
  // «1985» es el nombre: un vino de solera, oxidativo.
  if (ruta === "1985") return { nombre: "Diez Siglos Solera 1985", tipo: "generoso", anio: null };
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["diezsiglos.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. El Crianza y el Aniago son Ribera del Duero (salían como Rueda).",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoDiezSiglos(p.url, p.vino.nombre),
  minimoVinos: 15,
};

export default adaptador;
