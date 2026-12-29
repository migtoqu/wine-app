import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Vende por cajas; el título lleva añada y formato pegados. */
export function vinoSanz(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const madrid = /la-capital/.test(ruta);
  return {
    nombre: nombre.replace(/\s*[–-]?\s*(?:formato magnum|caja|estuche)\b.*$/i, "").replace(/\s+20\d{2}\b.*$/, "").trim(),
    tipo: madrid ? "tinto" : "blanco",
    denominacion: madrid ? "D.O. Vinos de Madrid" : "D.O. Rueda",
    formato: /magnum/.test(ruta) ? "Caja de 6 Magnum" : `Caja de ${/dressage/.test(ruta) ? 3 : 6} botellas`,
    ...(/\b(20\d{2})\b/.test(nombre) ? { anio: Number(nombre.match(/\b(20\d{2})\b/)![1]) } : {}),
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["vinossanz.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-27. La Capital es de Madrid. Fuera packs, estuches mixtos y la funda.",
  rutas: { patronFicha: /\/shop\/(?:finca-la-colina|sanz|la-chalada|el-loco)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoSanz(p.url, p.vino.nombre),
  minimoVinos: 13,
};

export default adaptador;
