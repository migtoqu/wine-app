import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Los espumosos (Clímax) y Montombra no llevan D.O. en su ficha; el resto dice «D.O. Penedès». */
export function vinoCanRafols(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const espumoso = /climax|parisad/.test(url);
  return {
    nombre: nombre.replace(/\s*\b20\d\d\b/g, "").trim(),
    tipo: espumoso ? "espumoso" : /rosat/.test(url) ? "rosado" : /blanc|pairal|calma|rocallis/.test(url) ? "blanco" : "tinto",
    denominacion: espumoso || /montombra/.test(url) ? "Vino de España" : "D.O. Penedès",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["canrafols.com", "canrafolsdelscaus.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. La web pasó de canrafolsdelscaus.com a canrafols.com; fuera lotes, club, visitas y aceite.",
  rutas: { patronFicha: /\/producte\/[a-z0-9-]+\/?$/, excluir: /\/producte\/(?:lot-|can-rafols-wine|caus-club|visita|oli-)|\/(?:es|en)\// },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoCanRafols(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 17,
};

export default adaptador;
