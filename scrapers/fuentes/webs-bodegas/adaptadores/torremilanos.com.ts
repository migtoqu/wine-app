import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los que la web pone en «Vinos D.O. Castilla y León»; el resto de tranquilos son Ribera del Duero. */
const CASTILLA_Y_LEON = /porron-de-lara|penalba-lopez-(?:pinot|vino-blanco)/;

export function vinoTorremilanos(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const cava = /-cava-/.test(url);
  const n = nombre.replace(/\s*\b20\d\d\b/g, "").replace(/^el (?=porr[óo]n)/i, "").trim();
  const p: ParcialProducto = {
    nombre: /torremilanos-crianza/.test(url) ? "Torremilanos Crianza" : /cyclo/.test(url) ? "Torremilanos Cyclo" : /roble-viejo/.test(url) ? "Torremilanos Roble Viejo" : n.replace(/^p(?=orr[óo]n)/, "P"),
    tipo: cava ? "espumoso" : /blanco/.test(url) ? "blanco" : /rosado|ojo-de-gallo/.test(url) ? "rosado" : "tinto",
    denominacion: cava ? "D.O. Cava" : CASTILLA_Y_LEON.test(url) ? "Vino de la Tierra de Castilla y León" : "D.O. Ribera del Duero",
  };
  if (/\/privado\//.test(url)) p.sinOferta = true;
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["torremilanos.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. D.O. según las páginas de vinos de la web; fuera los estuches.",
  rutas: { patronFicha: /\/tienda\/(?:vinos-torremilanos|privado)\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoTorremilanos(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 16,
};

export default adaptador;
