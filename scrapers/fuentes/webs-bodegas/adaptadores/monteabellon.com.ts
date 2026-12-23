import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La categoría de la tienda es la D.O. («D.O.Ca RIOJA»); los nombres van sin marca («5 meses»). */
export function vinoMonteabellon(url: string, nombre: string, categorias: string[]): ParcialProducto {
  const c = categorias.join(" ");
  const denominacion = /rioja/i.test(c) ? "D.O.Ca. Rioja" : /rueda/i.test(c) ? "D.O. Rueda" : /valdeorras/i.test(c) ? "D.O. Valdeorras"
    : /r[íi]as/i.test(c) ? "D.O. Rías Baixas" : /ribera/i.test(c) ? "D.O. Ribera del Duero" : null;
  if (!denominacion) return { nombre: "" };
  const n = nombre.replace(/meses/i, "Meses").replace(/do monte/i, "do Monte").trim();
  return {
    nombre: /^(?:\d+ meses|verdejo|finca )/i.test(n) ? `Monteabellón ${n}` : n,
    tipo: /ros[ée]|rosado/i.test(n + url) ? "rosado" : /verdejo|albari|godello/i.test(n) ? "blanco" : "tinto",
    denominacion,
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["monteabellon.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. D.O. por vino (todo salía como Ribera); fuera estuches, experiencias y las fichas «14-meses», «la-blanquera-2»… que son lotes con precio de varias botellas.",
  rutas: { patronFicha: /\/nuestros-vinos\/(?:monteabellon-[a-z0-9-]+|finca-athus(?:-vendimia)?|avaniel(?:-rosado)?|al-oeste-do-monte-[a-z]+)\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMonteabellon(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 11,
};
export default adaptador;
