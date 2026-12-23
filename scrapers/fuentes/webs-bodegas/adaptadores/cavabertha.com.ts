import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** «Preu per caixa de 6 ampolles»: todo se vende por cajas de seis. */
export function vinoBertha(_url: string, nombre: string, categorias: string[] = []): ParcialProducto {
  const cava = categorias.includes("Cava");
  if (!cava && !categorias.includes("Vi")) return { nombre: "" };
  return {
    nombre: /bertha/i.test(nombre) ? nombre : `Bertha ${nombre}`,
    tipo: cava ? "espumoso" : "blanco",
    denominacion: cava ? "D.O. Cava" : "D.O. Penedès",
    formato: "Caja de 6 botellas",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["cavabertha.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Precio por caja de 6 (salía como botella); fuera visitas y actividades.",
  rutas: { patronFicha: /\/producte\/[a-z0-9-]+\/?$/, excluir: /\/producte\/(?:club-|visita|winebar)|\/(?:es|en)\// },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoBertha(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 11,
};

export default adaptador;
