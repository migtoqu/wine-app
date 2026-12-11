import type { AdaptadorSitio } from "./tipos.ts";

/** Fondillón, vinos de licor y «Dolç» son dulces; «Marina Espumante» es espumoso. */
export function tipoBocopa(texto: string): { tipo: "dulce" | "espumoso" } | null {
  if (/fondill[oó]n|vinos?[\s-]de[\s-]licor|\bdol[cç](?=[\s-]|$)|\/dolc-/i.test(texto)) return { tipo: "dulce" };
  if (/espumante/i.test(texto)) return { tipo: "espumoso" };
  return null;
}

/**
 * Bocopa (Petrer, D.O. Alicante). Fichas de vino en `/vinos/<vino>/` y tienda en `/producto/<vino>/`.
 * Los packs de la tienda («Pack 12 Laudum emblemáticos», «caja de 6 botellas» mezcladas) no son un
 * vino; el Fondillón y los «vinos de licor» son dulces aunque el genérico los lea como tintos.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["bocopa.com"],
  version: 3,
  modo: "completa",
  notas: "Cobertura 2026-12-10 (v2: lee la ficha HTML de la tienda, si no extraerVino no se aplica). Packs mezclados fuera; Fondillón, vinos de licor y Dolç como dulces; Marina Espumante como espumoso. Crawl-delay 120 s.",
  rutas: {
    patronFicha: /^https:\/\/www\.bocopa\.com\/(?:vinos|producto)\/[a-z0-9-]+\/?$/,
    excluir: /\/producto\/pack-/,
  },
  fichaHtmlWoo: true,
  extraerVino: (f) => tipoBocopa(`${f.url} ${f.vino.nombre}`),
  minimoVinos: 20,
};
export default adaptador;
