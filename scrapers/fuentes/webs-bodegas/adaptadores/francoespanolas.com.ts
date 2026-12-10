import type { AdaptadorSitio } from "./tipos.ts";

/**
 * Bodegas Franco-Españolas (Logroño): Rioja (Bordón, Diamante, Pálpito…) y Diamante Verdejo (Rueda).
 * Las fichas de Rioja no nombran la D.O.: sin otra pista es Rioja. Los Valparaíso de la tienda son de
 * Bodegas Valparaíso (Ribera del Duero), otra bodega del grupo: se quedan con su D.O. de la ficha.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["francoespanolas.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Con Rueda entre sus D.O., sus Rioja sin D.O. en la ficha quedaban ambiguos.",
  rutas: {
    patronFicha: /^https:\/\/(?:www\.francoespanolas\.com\/nuestros-vinos\/[a-z0-9-]+\/[a-z0-9-]+|tienda\.francoespanolas\.com\/producto\/[a-z0-9-]+)\/?$/,
  },
  // Una ficha que nombra otra D.O. (Rueda, Ribera del Duero) se queda con ella.
  extraerVino: (f) => (/\b(?:rueda|ribera del duero)\b/i.test(f.texto) ? null : { denominacion: "D.O.Ca. Rioja" }),
};
export default adaptador;
