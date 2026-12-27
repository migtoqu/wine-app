import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** El título acaba en «– Vino tinto»: de ahí sale el tipo. */
export function vinoLoliCasado(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const t = nombre.match(/[–-]\s*vino\s+(tinto|blanco dulce|blanco|rosado)\s*$/i)?.[1]?.toLowerCase();
  return {
    nombre: nombre.replace(/\s*[–-]\s*vino\s.*$/i, ""),
    tipo: /tardia/.test(ruta) || t === "blanco dulce" ? "dulce" : /cancilla|blanco/.test(ruta) || t === "blanco" ? "blanco" : /rosado/.test(ruta) ? "rosado" : "tinto",
    denominacion: "D.O.Ca. Rioja",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegaslolicasado.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. Nombre sin el tipo pegado; fuera aceites y visita.",
  rutas: { patronFicha: /\/producto\/(?:loli-casado|jaun|polus)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoLoliCasado(p.url, p.vino.nombre),
  minimoVinos: 15,
};

export default adaptador;
