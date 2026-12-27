import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los precios son por caja de 6, salvo el dulce (suelto) y el moscatel (3). */
export function vinoMalon(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const n = nombre.replace(/\s*\((?:caja|\d+ und).*$/i, "").replace(/[«»]/g, "").trim();
  return {
    nombre: /^(?:mal[oó]n|se[ñn]or|vi[ñn]a parot|plandenas|punto final|sottomarino|reinuevo|coraz[oó]n)/i.test(n) ? n : `Malón de Echaide ${n}`,
    tipo: /punto-final|moscatel/.test(ruta) ? "dulce" : /rosado|corazon/.test(ruta) ? "rosado" : /blanco/.test(ruta) ? "blanco" : "tinto",
    ...(/frizzante|punto-final|moscatel|plandenas/.test(ruta) ? {} : { denominacion: "D.O. Navarra" }),
    formato: /punto-final/.test(ruta) ? "1 botella" : `Caja de ${/moscatel/.test(ruta) ? 3 : 6} botellas`,
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["malondeechaide.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. Fuera lotes, accesorios y vinos personalizados.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /lote-|lote_|personalizado|manga|bomba|bolsa|tapon|sacacorchos|cortacapsulas/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMalon(p.url, p.vino.nombre),
  minimoVinos: 14,
};

export default adaptador;
