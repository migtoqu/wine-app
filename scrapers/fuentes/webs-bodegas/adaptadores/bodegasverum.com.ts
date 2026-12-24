import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Verum elabora en Tomelloso (Tierra de Castilla) y en Rioja. Los de la Patagonia son argentinos: fuera. */
export function vinoVerum(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: nombre.replace(/\s*\(magnum.*$/i, "").replace(/parcela n[ºo°]\s*(\d+)/i, "Parcela $1").trim(),
    tipo: ruta === "gran-cueva" ? "espumoso" : /rosado/.test(ruta) ? "rosado" : /airen|naranja|albillo|terra$|blanc/.test(ruta) ? "blanco" : "tinto",
  };
  if (/iterverum|ilusioverum/.test(ruta)) p.denominacion = "D.O.Ca. Rioja";
  else if (ruta !== "gran-cueva") p.denominacion = "Vino de la Tierra de Castilla";
  if (/magnum/.test(ruta)) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasverum.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Fuera los vinos de la Patagonia (Argentina) y los aguardientes.",
  rutas: { patronFicha: /\/producto\/(?:verum-|ulterior-|iterverum-|ilusioverum-|gran-cueva)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoVerum(p.url, p.vino.nombre),
  minimoVinos: 18,
};

export default adaptador;
