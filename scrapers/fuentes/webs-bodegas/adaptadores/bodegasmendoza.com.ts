import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** «EM Chardonnay Barrica – ECO» → «Enrique Mendoza Chardonnay Barrica». Cada vino, en botella y en caja («…-caja-6x»). */
export function vinoMendoza(url: string, nombre: string): ParcialProducto {
  const p: ParcialProducto = {
    nombre: nombre.replace(/\s*[–-]\s*ECO$/i, "").replace(/^EM\s+/, "Enrique Mendoza "),
    tipo: /dolc|moscatel/.test(url) ? "dulce" : /rosado/.test(url) ? "rosado" : /chardonnay|blanco/.test(url) ? "blanco" : "tinto",
    denominacion: "D.O. Alicante",
  };
  // La Tremenda Monastrell en caja no lleva «caja» en la URL, pero cuesta seis veces la botella.
  if (/-caja-6x|\/em-la-tremenda-monastrell/.test(url)) p.formato = "Caja de 6 botellas";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasmendoza.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Las cajas de 6 no lo dicen en el nombre: salían como botella a seis veces su precio. Dolç es dulce.",
  rutas: { patronFicha: /\/producto\/[a-z0-9_-]+\/?$/, excluir: /\/en\/|\/producto\/(?:pack|especial)/ },
  evidenciasMin: 0,
  extraerVino: (f) => vinoMendoza(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoMendoza(p.url, p.vino.nombre),
  minimoVinos: 14,
};
export default adaptador;
