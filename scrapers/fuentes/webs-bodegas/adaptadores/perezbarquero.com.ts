import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

export function vinoPerezBarquero(url: string, nombre: string, categorias: string[] = []): ParcialProducto {
  const c = categorias.join(" ");
  const espumoso = /g1-brut/.test(url);
  const p: ParcialProducto = {
    nombre: espumoso ? "Pérez Barquero G1 Brut Nature" : nombre.replace(/\s*con estuche de madera/i, "").replace(/[()]/g, "").trim(),
    tipo: espumoso ? "espumoso" : /pedro xim/i.test(c) ? "dulce" : /blancos/i.test(c) ? "blanco" : "generoso",
    denominacion: espumoso ? "Vino de España" : "D.O. Montilla-Moriles",
  };
  if (/fino-en-rama|px-de-cosecha|pedro-ximenez-de-cosecha/.test(url)) p.formato = "50 cl";
  // «1905» y «1955» son el año de la solera.
  const solera = url.match(/\/(19[05]5)-/)?.[1];
  if (solera) {
    p.anio = null;
    if (!p.nombre!.startsWith(solera)) p.nombre = `${solera} ${p.nombre}`;
  }
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["perezbarquero.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Soleras de 1905 y 1955 que faltaban; el espumoso G1, sin D.O.; fuera brandis, ron, vermuts, vinagres y spritz.",
  rutas: {
    patronFicha: /\/tienda\/[a-z0-9-]+\/?$/,
    excluir: /\/tienda\/(?:brandy|ron-|verm|vinagre|gracia-spritz|la-canada-pedro-ximenez-con)/,
  },
  evidenciasMin: 0,
  // Las soleras 1905 y 1955 no parecen vinos por su nombre y la tienda las deja a la ficha HTML.
  extraerVino: (f) => {
    const { formato: _, ...vino } = vinoPerezBarquero(f.url, f.vino.nombre, [/pedro-ximenez/.test(f.url) ? "Pedro Ximénez" : ""]);
    return vino;
  },
  extraerProducto: (p) => vinoPerezBarquero(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 22,
};

export default adaptador;
