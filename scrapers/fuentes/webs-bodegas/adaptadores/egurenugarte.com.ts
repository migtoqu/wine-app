import { extraerVariedades } from "../extraer.ts";
import type { AdaptadorSitio } from "./tipos.ts";

/** Nombres que son solo el estilo o la uva: en la etiqueta llevan delante «Eguren Ugarte». */
const SIN_MARCA = /^(?:(?:gran )?reserva|crianza|garnacha|graciano|maturana|malvas[ií]a|tempranillo blanco|garnacha blanca|maceraci[oó]n carb[oó]nica|brut nature|blanco|rosado|crianza rosado|rosado crianza|rosado fermentado en barrica)\b/i;

/**
 * Eguren Ugarte (Laguardia, Rioja Alavesa). Tienda `/producto/` y catálogo `/fichas-vinos/` con los
 * mismos vinos: del catálogo valen solo los que no se venden (Maturana, Malvasía, Tempranillo
 * Blanco). Fuera mágnum, 3 l y 375 ml (el mismo vino). Los nombres de estilo («Crianza») llevan la marca.
 */
const adaptador: AdaptadorSitio = {
  dominios: ["egurenugarte.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. Vinos sin marca («Reserva»), duplicados por formato y por catálogo.",
  rutas: {
    patronFicha: /^https:\/\/egurenugarte\.com\/(?:producto\/[a-z0-9-]+|fichas-vinos\/(?:maturana|malvasia|tempranillo-blanco))\/?$/,
    excluir: /\/(?:en|fr|de)\/|-(?:magnum|3l|375-ml|1500ml)[a-z0-9-]*\/?$/,
  },
  extraerVino: (f) => {
    let nombre = f.vino.nombre.replace(/^ros[eé] divin \(fermentado en barrica$/i, "Rosado Fermentado en Barrica").trim();
    if (/rosado crianza/i.test(nombre)) nombre = "Crianza Rosado";
    if (SIN_MARCA.test(nombre)) nombre = `Eguren Ugarte ${nombre}`;
    const p: ReturnType<NonNullable<AdaptadorSitio["extraerVino"]>> = { nombre, denominacion: "D.O.Ca. Rioja" };
    // Monovarietales («Maturana», «Garnacha»): la uva del nombre, no las del texto de la página.
    const uvas = extraerVariedades(nombre);
    if (uvas.length === 1 && !/reserva|crianza/i.test(nombre)) p!.variedades = uvas;
    return p;
  },
  minimoVinos: 20,
};
export default adaptador;
