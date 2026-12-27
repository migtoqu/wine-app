import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Todo Bierzo menos Cigüeña Albarín: su ficha dice que queda fuera de la D.O. */
export function vinoEncima(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  return {
    nombre: nombre.replace(/\s+[–-]\s+/g, " "),
    tipo: /clarete/.test(ruta) ? "rosado" : /mencia|estaladina|crianza-tinto/.test(ruta) ? "tinto" : "blanco",
    denominacion: /albarin/.test(ruta) ? "Vino de España" : "D.O. Bierzo",
    formato: "75 cl",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["encimawines.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-28. El precio es el de la botella de 75 cl; fuera el cheque regalo y el pack.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /cheque|pack-/ },
  evidenciasMin: 0,
  tiendaSinFiltro: true,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoEncima(p.url, p.vino.nombre),
  minimoVinos: 18,
};

export default adaptador;
