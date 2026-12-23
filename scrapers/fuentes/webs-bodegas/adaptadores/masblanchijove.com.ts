import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Vinos: gamas Saó y Troballa, y los mágnum de artista (Saó Expressiu con etiqueta de cada artista). */
export function vinoMasBlanch(url: string, nombre: string, categorias: string[]): ParcialProducto {
  const c = categorias.join(" | ");
  const artista = /m[àa]gnum/i.test(c);
  if (!artista && !/sa[óo]|troballa/i.test(c)) return { nombre: "" };
  const p: ParcialProducto = {
    nombre: artista ? `Saó Expressiu ${nombre}` : nombre,
    tipo: /blanc(?:-|\/|$)/.test(url) ? "blanco" : /rosat/.test(url) ? "rosado" : "tinto",
    denominacion: "D.O. Costers del Segre",
  };
  if (artista) p.formato = "Magnum";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["masblanchijove.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Los 65 € de los vinos de artista son de un mágnum; Saó Rosat es rosado; fuera aceites, conciertos y visitas.",
  rutas: { patronFicha: /\/producte\/[^/?#]+\/?$/ },
  evidenciasMin: 0,
  // Todo el catálogo viene por la tienda, con su categoría; el HTML suelto lo repetiría sin ella.
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMasBlanch(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 22,
};
export default adaptador;
