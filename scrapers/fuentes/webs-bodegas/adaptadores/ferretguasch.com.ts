import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La tienda repite cada producto en catalán e inglés (categorías «CA» y «EN»): solo el español. */
export function vinoFerretGuasch(url: string, nombre: string, categorias: string[] = []): ParcialProducto {
  if (categorias.some((c) => c === "CA" || c === "EN")) return { nombre: "" };
  const n = nombre.replace(/\b20\d\d\b|\b100 ?%|\becol[óo]gico\b|\beco\b/gi, " ").replace(/\s+/g, " ").trim();
  if (/brut nature/i.test(n)) return { nombre: `Ferret Guasch ${n}`, tipo: "espumoso", denominacion: "D.O. Cava" };
  // El ancestral es de uva de Tarragona y su ficha no da D.O.
  if (/ancestral/i.test(n)) return { nombre: n, tipo: "espumoso", denominacion: "Vino de España" };
  return { nombre: n.replace(/\bvino (?=blanco|rosado|tinto)/i, ""), tipo: /rosado/i.test(n) ? "rosado" : /tinto/i.test(n) ? "tinto" : "blanco" };
}

const adaptador: AdaptadorSitio = {
  dominios: ["ferretguasch.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Tres idiomas en la misma tienda; fuera vinagres. La web no da D.O. de los tranquilos.",
  rutas: { patronFicha: /ferretguasch\.com\/(?:producto\/[a-z0-9-]+|gebre-tinto[a-z0-9-]*|nadia)\/?$/, excluir: /vinagre|vinegar/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoFerretGuasch(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 11,
};

export default adaptador;
