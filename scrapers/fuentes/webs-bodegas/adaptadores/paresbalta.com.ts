import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const PARES = "Parés Baltà";

/** Tres casas en una tienda: Parés Baltà (Penedès y Cava), Gratavinum (Priorat) y Dominio Romano (Ribera del Duero). */
export function vinoParesBalta(url: string, nombre: string, categorias: string[]): ParcialProducto {
  if (!categorias.includes("Botellas") || /aceite|miel/.test(url)) return { nombre: "" };
  const n = nombre.replace(/, Vi de Paratge$/i, "").replace(/’/g, "'").replace(/&pi;/g, "π").replace(/^rdr$/i, "RDR").trim();
  if (categorias.includes("Gratavinum")) return { nombre: n, bodega: "Gratavinum", denominacion: "D.O.Ca. Priorat", tipo: /postres/.test(url) ? "dulce" : "tinto" };
  if (categorias.includes("Dominio Romano")) return { nombre: n, bodega: "Dominio Romano", denominacion: "D.O. Ribera del Duero", tipo: "tinto" };
  if (categorias.includes("Cavas")) return { nombre: /^bassegues$/i.test(n) ? "Bassegues Brut Nature" : n, bodega: PARES, denominacion: "D.O. Cava", tipo: "espumoso" };
  const p: ParcialProducto = { nombre: n, bodega: PARES };
  // La web no da D.O. a Honeymoon ni a Mà Estesa.
  if (!/honeymoon|estesa/.test(url)) p.denominacion = "D.O. Penedès";
  if (/postre/.test(url)) p.tipo = "dulce";
  else if (/ancestral/.test(url)) p.tipo = "espumoso";
  else if (/radix|ros-de-pacs/.test(url)) p.tipo = "rosado";
  else if (/materia-prima-blanco/.test(url)) p.tipo = "blanco";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["paresbalta.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Gratavinum y Dominio Romano a su bodega; los cavas son espumosos; fuera aceite, miel, visitas y vales.",
  rutas: { patronFicha: /\/tienda\/(?:[a-z0-9-]+\/)+[a-z0-9-]+\/?$/, excluir: /\/tienda\/(?:visitas|vales-de-regalo)\// },
  evidenciasMin: 0,
  bodegaSitio: PARES,
  marcas: [],
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoParesBalta(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 45,
};
export default adaptador;
