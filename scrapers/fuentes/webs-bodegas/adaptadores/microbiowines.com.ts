import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Verdejos y tintos de Ismael Gozalo; la web no da D.O. de ninguno. Los «Orange» son blancos con pieles. */
export function vinoMicrobio(url: string, nombre: string, categorias: string[] = []): ParcialProducto {
  const p: ParcialProducto = {
    nombre: nombre.replace(/evoluci[óÓ]n/i, "Evolución").replace(/[“”"]/g, "").replace(/\s*\b50 cl\b/i, "").trim(),
    tipo: /circustancial/.test(url) ? "dulce" : /-rose\//.test(url) ? "rosado"
      : categorias.some((c) => /orange/i.test(c)) ? "blanco" : /rufete|sietejuntos|brutal-20/.test(url) ? "tinto" : "blanco",
  };
  if (/evolucion|circustancial/.test(url)) p.formato = "50 cl";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["microbiowines.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Un nombre por vino; fuera packs, cajas y vinagre.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:pack-|calentamiento|7-j|vinagre|evolucion-caja)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMicrobio(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 16,
};

export default adaptador;
