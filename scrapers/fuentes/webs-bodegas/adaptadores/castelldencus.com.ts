import type { AdaptadorSitio } from "./tipos.ts";

/** Castell d'Encús (Costers del Segre). El genérico lee bien los 14 vinos; solo Taïka, espumoso, salía como blanco. */
const adaptador: AdaptadorSitio = {
  dominios: ["castelldencus.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-23. Taïka es espumoso (lo dice su ficha).",
  rutas: { patronFicha: /\/producto\/[a-z0-9-]+\/?$/ },
  evidenciasMin: 1,
  extraerVino: (f) => (/taika/.test(f.url) ? { tipo: "espumoso" } : null),
  extraerProducto: (p) => (/taika/.test(p.url) ? { tipo: "espumoso" } : null),
  minimoVinos: 13,
};
export default adaptador;
