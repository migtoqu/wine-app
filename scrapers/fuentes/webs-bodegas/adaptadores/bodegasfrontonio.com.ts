import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El color no está en la ficha: Simetría Dispersa y Maniático se describen como blancos; Estrafalario y Sal Rosa, rosados. */
export function vinoFrontonio(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const p: ParcialProducto = {
    nombre: nombre.replace(/\b\d(?:[.,]\d+)?\s?L\b|\bmagnum\b|\b20\d\d\b/gi, " ").replace(/\s+/g, " ").trim()
      .replace(/^tgwc xxix santa crux/i, "TGWC XXIX Santa Crux").replace(/^(?=Psicodélico|Supersónico|Telescópico)/, "Frontonio "),
    tipo: /estrafalario|sal-rosa/.test(url) ? "rosado" : /blanco|macabeo|__trashed|simetria|maniatico/.test(url) ? "blanco" : "tinto",
    // Paradavella es una colaboración con Envínate en Ribeira Sacra; la ficha no da D.O.
    denominacion: /paradavella/.test(url) ? "Vino de España" : "Vino de la Tierra de Valdejalón",
  };
  if (/-3l\/?$/.test(url)) p.formato = "3 L";
  else if (/-15l\/?$|magnum/.test(url)) p.formato = "Magnum";
  // Sin ficha: no se sabe de qué color es.
  if (/cuadrado-maldito/.test(url)) delete p.tipo;
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasfrontonio.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Solo las fichas en español; color y formato que la tienda no da; fuera cupos, club y eventos.",
  rutas: { patronFicha: /\/producto\/[a-z0-9_-]+\/?$/, excluir: /\/en\/|\/producto\/(?:cupos|dia-del|suscripcion)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoFrontonio(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 28,
};

export default adaptador;
