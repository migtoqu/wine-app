import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Paco & Lola (Meaño, D.O. Rías Baixas). La tienda (`/tienda-producto/`) es el catálogo vigente;
 * `/productos/` es el antiguo (añadas pasadas, fichas sin datos). «AGOTADO» va en el nombre.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["pacolola.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Solo la tienda; fuera el catálogo antiguo de /productos/ y el «AGOTADO» del nombre.",
  fichaHtmlWoo: true,
  rutas: { patronFicha: /^https:\/\/pacolola\.com\/tienda-producto\/[a-z0-9_-]+\/?$/ },
  extraerVino: (f) => {
    const nombre = f.vino.nombre.replace(/\s*[-–]?\s*agotado\s*$/i, "").trim();
    return nombre === f.vino.nombre ? null : { nombre };
  },
  minimoVinos: 12,
};
export default adaptador;
