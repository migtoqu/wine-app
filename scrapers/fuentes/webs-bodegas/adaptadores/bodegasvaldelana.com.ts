import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Las gamas se venden por cajas de 6; los viñedos singulares, Juan Valdelana y Centvm Vitis, por botellas. */
const POR_BOTELLA = /\/(?:finca-|vinedo-singular|estuches-jvv|centvm|botellon)/;

export function vinoValdelana(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const botellon = /botellon-(\d)-litros-(agnvs|valdelana)/.exec(url);
  return {
    nombre: botellon ? (botellon[2] === "agnvs" ? "AGNVS De Autor Crianza" : "Familia Valdelana Crianza")
      : /centvm/.test(url) ? "Centvm Vitis" : nombre,
    tipo: /garnacha|rosado/.test(url) ? "rosado" : /blanco|malvasia|estuches-jvv\/?$|ladron-de-guevara-semidulce/.test(url) ? "blanco" : "tinto",
    denominacion: "D.O.Ca. Rioja",
    formato: botellon ? `${botellon[1]} litros` : POR_BOTELLA.test(url) ? "Botella de 75 cl" : "Caja de 6 botellas",
  };
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasvaldelana.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Tipo de cada vino (26 estaban en revisión) y precio por caja de 6; fuera packs, estuches, aceite, copas y visitas.",
  rutas: {
    patronFicha: /\/tienda\/[a-z0-9-]+\/?$/,
    excluir: /\/tienda\/(?:[^/]*(?:pack|visita|estuche-|aceite|copas|maridaje)|vinedos-singulares|funda|micro-|lamina|sacacorchos|centvm-vitis-estuche)/,
  },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoValdelana(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 36,
};

export default adaptador;
