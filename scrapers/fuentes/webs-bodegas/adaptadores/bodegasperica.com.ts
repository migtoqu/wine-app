import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La tienda cobra cajas de 3 botellas: la ficha da aparte el precio por botella. */
export function vinoPerica(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const magnum = /magnum/.test(ruta);
  const cava = /^cava/.test(ruta);
  return {
    nombre: nombre.replace(/\s*m[áa]gnum$/i, ""),
    tipo: cava ? "espumoso" : /rosado/.test(ruta) ? "rosado" : /blanco|chardonnay|vendimia/.test(ruta) ? "blanco" : "tinto",
    denominacion: cava ? "D.O. Cava" : "D.O.Ca. Rioja",
    formato: magnum ? "Caja de 3 Magnum" : "Caja de 3 botellas",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasperica.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. El precio es de 3 botellas (salía como de una); el cava, a su D.O.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /estuche/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoPerica(p.url, p.vino.nombre),
  minimoVinos: 15,
};

export default adaptador;
