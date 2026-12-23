import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

export function vinoMuga(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const cava = /\/cava-/.test(url);
  const n = nombre.replace(/\s*\b20\d\d\b/g, "").trim();
  const p: ParcialProducto = {
    // «Muga» a secas es el crianza (así lo llaman sus formatos: «Crianza – Caja de 6»).
    nombre: /^muga$/i.test(n) ? "Muga Crianza" : n,
    tipo: cava ? "espumoso" : /rose|rosado/.test(url) ? "rosado" : /blanco/.test(url) ? "blanco" : "tinto",
    denominacion: cava ? "D.O. Cava" : "D.O.Ca. Rioja",
  };
  // Botella o mágnum a un solo precio: no se sabe de cuál es.
  if (/millesime/.test(url)) p.sinOferta = true;
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasmuga.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Los Conde de Haro son D.O. Cava (salían como Rioja); fuera aceite, cajas y accesorios.",
  rutas: { patronFicha: /\/tienda\/comprar\/(?:muga|cava-conde|flor-de|prado|torre|el-anden)[a-z0-9-]*\/?$/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoMuga(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 12,
};

export default adaptador;
