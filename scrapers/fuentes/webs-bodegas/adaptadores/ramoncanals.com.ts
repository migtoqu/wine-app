import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los precios de la tienda son de relleno (4, 5, 6, 7… y 30 € para casi todo): no se guardan. */
export function vinoRamonCanals(url: string, nombre: string, categorias: string[] = []): ParcialProducto {
  const c = categorias.join(" ");
  const cava = /cava (?:gran )?reserva|caves/i.test(c);
  const n = nombre.normalize("NFC")
    .replace(/’/g, "'").replace(/\bDOQ? (?:priorat|montsant)\b|ec[òo]l[òo]gic|(?:\bi )?veg[àa]|\b20\d\d\b/gi, " ")
    .replace(/\s+i\s*$/i, "").replace(/\s+/g, " ").trim()
    .replace(/^(?:ONNA NEGRE|MARTA ULTRAVIOLET)/, (m) => m.toLowerCase().replace(/(?:^| )[a-z]/g, (l) => l.toUpperCase()));
  const testimo = /testimo-infinit-(blanc|negre)/.exec(url)?.[1];
  return {
    nombre: testimo ? `T'estimo Infinit ${testimo === "blanc" ? "Blanc" : "Negre"}` : n,
    tipo: cava ? "espumoso" : /vi negre/i.test(c) ? "tinto" : /fragancia/.test(url) ? "rosado" : "blanco",
    denominacion: cava ? "D.O. Cava" : /sentiments/.test(url) ? "D.O.Ca. Priorat" : /siana/.test(url) ? "D.O. Montsant" : "D.O. Penedès",
    sinOferta: true,
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["ramoncanals.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. D.O. y color de la categoría (los cavas salían como blancos); precios de relleno.",
  rutas: { patronFicha: /\/producte\/[a-z0-9-]+\/?$/, excluir: /\/(?:es|en)\// },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoRamonCanals(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 22,
};

export default adaptador;
