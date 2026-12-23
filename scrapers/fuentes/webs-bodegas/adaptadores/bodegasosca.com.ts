import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

/** Vinos que la tienda solo vende en pack de 3 o de 6: el precio «desde» es el del pack de 3. */
const DESDE_TRES = /lainsa-(?:roble|vino-blanco|vino-rosado|tinto-joven)|impar-(?:roble|vino-)|osca-(?:roble|moristel-crianza|tinto-joven|blanco)|vino-rosado-osca|cava-brut/;

export function vinoOsca(url: string, nombre: string, _categorias: string[] = []): ParcialProducto {
  const cava = /\/cava-/.test(url);
  const p: ParcialProducto = {
    nombre: cava ? "Mascún Cava Brut Nature" : nombre
      .replace(/’/g, "'").replace(/Mascûn/gi, "Mascún").replace(/^botella magnum\s+/i, "").replace(/\s*\b150 ml\.?$/i, "")
      .replace(/(crianza|reserva|roble|garnacha|blanca|gewürztraminer) vino (?:tinto|blanco)/i, "$1")
      .replace(/\bvino (?=tinto|rosado|blanco)/i, "").replace(/\s+/g, " ").trim(),
    tipo: cava ? "espumoso" : /rosado/.test(url) ? "rosado" : /blanc|riesling|gewurz/.test(url) ? "blanco" : "tinto",
    denominacion: cava ? "D.O. Cava" : "D.O. Somontano",
  };
  if (/magnum/.test(url)) p.formato = "Magnum";
  else if (DESDE_TRES.test(url)) p.formato = "Pack de 3 botellas";
  // «¡CO!» cuesta 30 € y la ficha no dice cuántas botellas son.
  if (/\/co-tinto/.test(url)) p.sinOferta = true;
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["bodegasosca.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Nombres sin «vino tinto»; packs de 3 con sus unidades; fuera lotes, cajas y citas.",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/, excluir: /\/producto\/(?:lote-|caja-|cita)/ },
  evidenciasMin: 0,
  extraerVino: () => ({ nombre: "" }),
  extraerProducto: (p) => vinoOsca(p.url, p.vino.nombre, p.categorias),
  minimoVinos: 28,
};

export default adaptador;
