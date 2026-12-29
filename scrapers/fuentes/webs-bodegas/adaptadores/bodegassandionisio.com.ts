import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const VINOS: [RegExp, string, string, boolean][] = [
  [/^polemic/, "Polémic@ Blanco Espumoso", "espumoso", false],
  [/dulcemainetes/, "Mainetes Monastrell Dulce", "dulce", true],
  [/txopo/, "Txopo Monastrell Garnacha Tintorera", "tinto", false],
  [/^sauvignon/, "Señorío de Fuenteálamo Sauvignon Blanc", "blanco", false],
  [/^verdejomainetes/, "Mainetes Verdejo", "blanco", true],
  [/mainetes-crianza/, "Mainetes Crianza", "tinto", true],
  [/petit-verdot/, "Mainetes Petit Verdot", "tinto", true],
  [/^monastrell-roble/, "Señorío de Fuenteálamo Monastrell Roble", "tinto", true],
  [/^syrah-roble/, "Señorío de Fuenteálamo Syrah Roble", "tinto", false],
  [/^rosado-joven/, "Señorío de Fuenteálamo Rosado Monastrell", "rosado", true],
  [/^blanco-joven/, "Señorío de Fuenteálamo Verdejo", "blanco", true],
  [/^tinto-joven/, "Señorío de Fuenteálamo Monastrell", "tinto", true],
];

/** Títulos con la marca pegada detrás: aquí va delante. La D.O. solo donde la ficha la da. */
export function vinoSanDionisio(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const [n, tipo, jumilla] = VINOS.find(([re]) => re.test(ruta))?.slice(1) as [string, ParcialProducto["tipo"], boolean] ?? [nombre, undefined, false];
  return {
    nombre: n,
    ...(tipo ? { tipo } : {}),
    ...(jumilla ? { denominacion: "D.O. Jumilla" } : {}),
    formato: /magnum/.test(ruta) ? "Magnum" : /dulce/.test(ruta) ? "50 cl" : "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegassandionisio.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera aceite y el pack.",
  rutas: { patronFicha: /\/producto\/[^/]+\/?$/, excluir: /aceite|pack/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoSanDionisio(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
