import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Solo los que se llaman «Cava» son D.O. Cava; los naturales no dicen ninguna. */
export function vinoCuscoBerga(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const cava = /^cava\b/i.test(nombre);
  return {
    nombre: `Cuscó Berga ${nombre.replace(/^(?:cava|vi)\s+/i, "").replace(/\s+20\d{2}(?!\d)/, "").replace(/\s*guarda superior\s*$/i, "").replace(/\s*(Cova Gran|Sota Arrel)/, " $1").trim()}`,
    tipo: cava || /escumos/.test(ruta) ? "espumoso" : /negre/.test(ruta) ? "tinto" : /rosat|vermell/.test(ruta) ? "rosado" : "blanco",
    denominacion: cava ? "D.O. Cava" : "Vino de España",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["cuscoberga.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera lotes, packs y visitas.",
  rutas: { patronFicha: /\/producte\/(?:parellada-p9|malvasia-de|vi-xarelo|cusco-berga-(?:vi|brut))[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCuscoBerga(p.url, p.vino.nombre),
  minimoVinos: 13,
};

export default adaptador;
