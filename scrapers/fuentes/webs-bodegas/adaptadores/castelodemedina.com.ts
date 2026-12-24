import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Cada vino tiene ficha de botella y ficha de «Caja de 6 botellas de …»: es el mismo vino. */
export function vinoCastelo(url: string, nombre: string): ParcialProducto {
  const caja = /\/caja-/.test(url);
  const magnum = /magnum/.test(url);
  const tierra = /nouveau|roble|rose|syte|fume|prefiloxerico\/?$/.test(url) && !/verdejo/.test(url);
  const p: ParcialProducto = {
    nombre: nombre.replace(/^caja (?:de )?6 botellas (?:de )?/i, "").replace(/\s*m[áa]gnum.*$/i, "").replace(/^Syté/, "Castelo de Medina Syté").replace(/^S\. Collection/, "Castelo de Medina S. Collection").trim(),
    tipo: /vinos-rosados/.test(url) ? "rosado" : /vinos-tintos/.test(url) ? "tinto" : "blanco",
    denominacion: tierra ? "Vino de la Tierra de Castilla y León" : "D.O. Rueda",
  };
  if (magnum) p.formato = "Caja de 6 Magnum";
  else if (caja) p.formato = "Caja de 6 botellas";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["castelodemedina.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Las cajas de 6 van con su vino; Rueda y Castilla y León según la ficha técnica de cada uno.",
  rutas: { patronFicha: /\/es\/tienda\/vinos-[a-z]+\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCastelo(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
