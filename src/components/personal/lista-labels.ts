import type { Dictionary } from "@/i18n/dictionaries/es";
import type { ListaFormLabels } from "./lista-forms";

// Textos planos para los formularios de listas (sin las funciones del diccionario).
export function listaFormLabels(dict: Dictionary): ListaFormLabels {
  const t = dict.listas;
  return {
    nombre: t.nombre,
    nombrePlaceholder: t.nombrePlaceholder,
    descripcion: t.descripcion,
    create: t.create,
    save: t.save,
    saved: t.saved,
    errors: t.errors,
  };
}
