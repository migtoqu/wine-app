import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** La tienda es la del grupo: la categoría dice la bodega (Baigorri, Granbazán, Quinta do Sil). */
export function vinoBaigorri(url: string, nombre: string, categorias: string[] = []): ParcialProducto {
  const c = categorias.join(" ");
  if (/quinta do sil/i.test(c)) {
    return { nombre: /san-mart/.test(url) ? "San Martiño do Sil" : nombre, bodega: "Quinta do Sil", tipo: "blanco", denominacion: "D.O. Valdeorras" };
  }
  if (/granbaz/i.test(c)) {
    return {
      nombre: /contrapunto/.test(url) ? "Contrapunto Albariño" : /veigalobos/.test(url) ? "Granbazán Veigalobos Albariño" : `${nombre} Albariño`,
      bodega: "Bodegas Granbazan", tipo: /extra-brut/.test(url) ? "espumoso" : "blanco", denominacion: "D.O. Rías Baixas",
    };
  }
  if (!/baigorri/i.test(c)) return { nombre: "" };
  return {
    nombre: nombre.replace(/finca la(s?) (?=\p{L})/iu, (_m, s) => `Finca La${s} `).replace(/quintanilla/, "Quintanilla").replace(/ (crianza|reserva)$/, (m) => m.replace(/[cr]/, (l) => l.toUpperCase())),
    bodega: "Bodegas Baigorri",
    tipo: /rosado/.test(url) ? "rosado" : /blanc/.test(url) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    // El «desde» del crianza es la botella de 50 cl.
    ...(/baigorri-crianza/.test(url) ? { formato: "50 cl" } : {}),
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasbaigorri.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Los albariños de Granbazán van a su bodega y los godellos de Quinta do Sil, a revisión; fuera estuches y experiencias.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:estuche|pack|bono)/ },
  evidenciasMin: 0,
  bodegaSitio: "Bodegas Baigorri",
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoBaigorri(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 20,
};

export default adaptador;
