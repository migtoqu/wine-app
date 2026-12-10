import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bocopa (Petrer, D.O. Alicante). Fichas de vino en `/vinos/<vino>/` y tienda en `/producto/<vino>/`.
 * Los packs de la tienda («Pack 12 Laudum emblemáticos», «caja de 6 botellas» mezcladas) no son un
 * vino; el Fondillón y los «vinos de licor» son dulces aunque el genérico los lea como tintos.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bocopa.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Packs mezclados fuera; Fondillón y vinos de licor como dulces. Crawl-delay 120 s.",
  rutas: {
    patronFicha: /^https:\/\/www\.bocopa\.com\/(?:vinos|producto)\/[a-z0-9-]+\/?$/,
    excluir: /\/producto\/pack-/,
  },
  extraerVino: (f) => (/fondill[oó]n|vino de licor/i.test(`${f.url} ${f.vino.nombre}`) ? { tipo: "dulce" } : null),
  minimoVinos: 20,
};
export default adaptador;
