import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La D.O. es la del atributo de cada producto: la bodega elabora también en Rueda, Toro y Galicia. */
export function vinoPenafiel(url: string, nombre: string): ParcialProducto {
  const casa = /casa-de-las-locas/.test(url);
  return {
    nombre,
    tipo: casa || /verdejo|alba-de-miros/.test(url) ? "blanco" : "tinto",
    denominacion: /albarino/.test(url) ? "D.O. Rías Baixas" : /ribeiro/.test(url) ? "D.O. Ribeiro" : /godello/.test(url) ? "D.O. Monterrei"
      : /cuenta-ovejas/.test(url) ? "D.O. Toro" : /verdejo|alba-de-miros/.test(url) ? "D.O. Rueda" : "D.O. Ribera del Duero",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegaspenafiel.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. D.O. de cada vino por el atributo de la tienda (Ribera, Rueda, Toro, Rías Baixas, Ribeiro, Monterrei).",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoPenafiel(p.url, p.vino.nombre),
  minimoVinos: 24,
};

export default adaptador;
