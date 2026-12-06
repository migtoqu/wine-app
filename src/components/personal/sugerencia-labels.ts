import type { Dictionary } from "@/i18n/dictionaries/es";
import type { SugerenciaFormLabels } from "./sugerencia-form";

export function sugerenciaFormLabels(dict: Dictionary): SugerenciaFormLabels {
  const t = dict.sugerencias;
  return {
    campo: t.campo,
    campoPlaceholder: t.campoPlaceholder,
    campos: t.campos,
    nombreVino: t.nombreVino,
    nombreBodega: t.nombreBodega,
    bodegaDelVino: t.bodegaDelVino,
    url: t.url,
    urlHint: t.urlHint,
    texto: t.texto,
    textoHint: t.textoHint,
    send: t.send,
    errors: t.errors,
  };
}
