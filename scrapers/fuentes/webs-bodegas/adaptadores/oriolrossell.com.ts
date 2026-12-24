import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La ficha da el precio por botella; la tienda cobra algunas por caja (las dos Reserva de la Propietat y el mágnum). */
export function vinoOriolRossell(url: string, nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const cava = /\/cava\//.test(url);
  const n = /magnum/.test(ruta) ? "Brut Nature Reserva" : nombre.replace(/^cava\s+/i, "").toLowerCase().replace(/(^|\s)(?!de |la )(\S)/g, (_, a: string, b: string) => a + b.toUpperCase()).replace("Mitic", "Mític");
  const p: ParcialProducto = {
    nombre: `Oriol Rossell ${n}`,
    tipo: cava ? "espumoso" : /beach/.test(ruta) ? "rosado" : /rocaplana|carro-gros/.test(ruta) ? "tinto" : "blanco",
    denominacion: cava ? "D.O. Cava" : "D.O. Penedès",
  };
  if (/mitic/.test(ruta)) p.anio = null;
  if (/magnum/.test(ruta)) p.formato = "Caja de 3 Magnum";
  else if (/^reserva-de-la-propietat/.test(ruta)) p.formato = "Caja de 6 botellas";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["oriolrossell.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Fuera visitas y catas; tres cavas se cobran por caja.",
  rutas: { patronFicha: /\/botiga\/(?:cava|vi)\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoOriolRossell(p.url, p.vino.nombre),
  minimoVinos: 15,
};

export default adaptador;
