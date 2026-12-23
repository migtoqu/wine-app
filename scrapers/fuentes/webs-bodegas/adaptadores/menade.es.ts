import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** «1,50 L» y «Secala – Menade 1820» (la bodega histórica) van en el nombre del producto. */
export function vinoMenade(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const n = nombre
    .replace(/secala\s*[–-]\s*menade 1820/i, " ").replace(/\(solera[^)]*\)/i, " ").replace(/\b1,50? ?L\b\.?/i, " ").replace(/\b20\d\d\b/g, " ")
    .replace(/[\s.]+$/, "").replace(/\s+\./g, "").replace(/\s+/g, " ").trim();
  const p: ParcialProducto = {
    nombre: /menade/i.test(n) ? n : `Menade ${n}`,
    tipo: /nossa/.test(url) ? "tinto" : /dulce/.test(url) ? "dulce" : "blanco",
  };
  // La web no da la D.O. de cada vino: estos tres los venden las tiendas como V.T. Castilla y León.
  if (/adorado|sobrenatural|nossa/.test(url)) p.denominacion = "Vino de la Tierra de Castilla y León";
  if (/-15-l|-150-cl/.test(url)) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["menade.es"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Mágnum con su vino; blancos que salían como tintos; fuera enoturismo, aceite y vales.",
  rutas: { patronFicha: /\/producto\/(?:zorro-|sobrenatural|adorado|la-mision|nosso|nossa|menade-(?:sauvignon|verdejo)|sauvignon-)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMenade(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 9,
};

export default adaptador;
