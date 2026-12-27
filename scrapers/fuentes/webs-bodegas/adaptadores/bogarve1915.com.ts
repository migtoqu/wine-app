import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La ficha dice «D.O. La Mancha» o «I.G.P. Tierra de Castilla»; mistelas y generoso, nada. */
export function vinoBogarve(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const mancha = /^lacruz-vega-(?:roble|terroir|centenario|autor)/.test(ruta);
  const sinDo = /mistela|19-quince|bag-in-box/.test(ruta);
  return {
    nombre: /bag-in-box/.test(ruta) ? `Bogarve ${/blanco/.test(ruta) ? "Blanco" : "Tinto"} Bag in Box` : nombre.replace(/\s+[–-]\s+/g, " "),
    tipo: /mistela/.test(ruta) ? "dulce" : /19-quince/.test(ruta) ? "generoso" : /airen-espumoso/.test(ruta) ? "espumoso" : /rosado/.test(ruta) ? "rosado" : /airen|verdejo|sauvignon|blanco/.test(ruta) ? "blanco" : "tinto",
    denominacion: mancha ? "D.O. La Mancha" : sinDo ? "Vino de España" : "Vino de la Tierra de Castilla",
    ...(/bag-in-box/.test(ruta) ? { formato: "3 litros" } : {}),
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bogarve1915.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Todo salía como La Mancha. Fuera vermut, rosmut, packs, aceite y merchandising.",
  rutas: { patronFicha: /\/producto\/(?:alma-de-vega|lacruz-vega|memorias|19-quince|vino-(?:blanco|tinto)-bag)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoBogarve(p.url, p.vino.nombre),
  minimoVinos: 18,
};

export default adaptador;
