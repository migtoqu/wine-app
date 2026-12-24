import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

export function vinoMartinezLacuesta(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: /^(?:la-centenaria|125-anos|coleccion)/.test(ruta) ? `Martínez Lacuesta ${nombre}` : nombre,
    tipo: /viura|blanco/.test(ruta) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
  };
  if (/^125/.test(ruta)) p.anio = null;
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["martinezlacuesta.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Fuera vermuts, libro y visitas.",
  rutas: { patronFicha: /\/tienda\/familia-(?:martinez-lacuesta|campeador)\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMartinezLacuesta(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
