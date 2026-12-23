import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Varietales con el nombre de la uva («Garnacha»): «Viña Zorzal Garnacha». El Inquilino es su Rioja. */
export function vinoZorzal(url: string, nombre: string): ParcialProducto {
  const n = nombre.replace(/\s*\(1 litro\)/i, "").replace(/\s*\bmagnum\b/i, "").trim();
  const inquilino = /el-inquilino/.test(url);
  const p: ParcialProducto = {
    nombre: inquilino ? n : `Viña Zorzal ${n.replace(/^(?:vi[ñn]a )?zorzal\s+/i, "")}`,
    tipo: /blanc|chardonnay|viura|jirafas/.test(url) ? "blanco" : /rosado/.test(url) ? "rosado" : "tinto",
  };
  if (inquilino) p.denominacion = "D.O.Ca. Rioja";
  // Hecho a medias con una bodega de Aragón, y Nat Cool sin D.O. en la ficha: no se afirma Navarra.
  else if (!/frontonio|nat-cool/.test(url)) p.denominacion = "D.O. Navarra";
  // «senora-de-las-alturas-magnum-1» es la botella normal: el título no dice magnum.
  if (/1 litro/i.test(nombre)) p.formato = "1 litro";
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["vinazorzalwines.com"],
  version: 2,
  modo: "completa",
  notas: "Cobertura 2026-12-23 (v2). Catálogo de Shopify; un nombre por vino, magnum con su vino y El Inquilino como Rioja.",
  rutas: { patronFicha: /\/products\/[a-z0-9-]+$/, excluir: /pack|caja|estuche|regalo|tarjeta/ },
  evidenciasMin: 0,
  extraerVino: (f) => vinoZorzal(f.url, f.vino.nombre),
  extraerProducto: (p) => vinoZorzal(p.url, p.vino.nombre),
  minimoVinos: 20,
};
export default adaptador;
