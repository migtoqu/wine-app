import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los espumosos son Clàssic Penedès, no cava. El ancestral y el Lyric (licoroso) no dicen D.O. */
export function vinoMasComtal(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: nombre.replace(/<[^>]+>/g, " ").replace(/[’]/g, "'").replace(/Gran Angular(?=\S)/, "Gran Angular ").replace(/\s+/g, " ").trim(),
    tipo: /ancestral|brut/.test(ruta) ? "espumoso" : /lyric/.test(ruta) ? "dulce" : /rosat/.test(ruta) ? "rosado" : /cabernet|merlot|negre/.test(ruta) ? "tinto" : "blanco",
  };
  if (!/ancestral|lyric/.test(ruta)) p.denominacion = "D.O. Penedès";
  if (ruta === "lyric") p.formato = "50 cl";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["mascomtal.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Nombres con etiquetas HTML y «» Mas Comtal» duplicaban los vinos; fuera lotes y actividades.",
  rutas: { patronFicha: /\/botiga-online\/(?:gran-angular|antistiana|mas-comtal-brut|lyric|joan-mila|pomell|petrea|negre-|rosat-)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMasComtal(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
