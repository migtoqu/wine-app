import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const NOMBRES: Record<string, string> = {
  "sindicat-del-priorat": "Sindicat del Priorat", "la-rosada": "La Rosada", "el-cucut": "El Cucut", "pur": "Pur", "abellerol": "Abellerol", "xarello-2": "Fonoll",
  "maricel": "Maricel", "n-raims-imm-blanc": "Raïms de la Immortalitat Blanc", "n-jeronimus-2017": "Jeronimus", "eclectic2016-2": "Eclèctic",
  "raims-imm-ti-2016": "Raïms de la Immortalitat Tinto", "marta": "Marta In Memoriam", "like-2019": "Like!", "llum-del-cadi-negre-3": "Llum del Cadí Negre", "llum-del-cadi-blanc": "Llum del Cadí Blanc",
};

/** Priorat, Conca de Barberà y la Cerdanya (a 1.200 m, fuera de toda D.O.) además de la finca del Penedès. Marta y Like! no la dicen. */
export function vinoTorreVeguer(url: string, _nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const p: ParcialProducto = {
    nombre: NOMBRES[ruta] ? `Torre del Veguer ${NOMBRES[ruta]}` : "",
    tipo: ruta === "marta" ? "espumoso" : ruta === "la-rosada" ? "rosado" : /priorat|cucut|jeronimus|eclectic|imm-ti|negre/.test(ruta) ? "tinto" : "blanco",
  };
  if (/priorat/.test(ruta)) p.denominacion = "D.O.Ca. Priorat";
  else if (/rosada|cucut/.test(ruta)) p.denominacion = "D.O. Conca de Barberà";
  else if (/cadi/.test(ruta)) p.denominacion = "Vino de España";
  else if (!/marta|like/.test(ruta)) p.denominacion = "D.O. Penedès";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["torredelveguer.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. El Cucut y La Rosada son Conca de Barberà, y Llum del Cadí no tiene D.O. (salían como Penedès); fuera maridajes y visitas.",
  rutas: { patronFicha: /\/producto\/(?:sindicat-|la-rosada|el-cucut|pur|abellerol|xarello-|maricel|n-|eclectic|raims-|marta|like-|llum-)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoTorreVeguer(p.url, p.vino.nombre),
  minimoVinos: 14,
};

export default adaptador;
