// Webs del grupo Bastida (Bodegas Bastida, Bodegas Alceño): mismo tema de WordPress a medida
// («bodegasbastida»), con las fichas como tipo de contenido «product» fuera de la API REST.
import { limpiarEspacios } from "../../../lib/texto.ts";
import { tipoDe } from "../extraer.ts";
import { texto } from "./comun.ts";
import type { AdaptadorSitio, FichaAdaptador, ParcialVino } from "./tipos.ts";

/** Etiquetas de `h6.tipo` que distinguen fichas con el mismo título («Romeo» Blanco, Rosado, Roble…). */
const VARIANTE = /^(blanco|rosado|tinto|roble|organic|monastrell|garnacha|tempranillo|tinto tempranillo|syrah)$/i;
/** Nombres que ya dicen su estilo: no se les añade la etiqueta. */
const CON_ESTILO = /\b(blanco|rosado|ros[eé]|tinto|selecci[oó]n|dulce|brut|nature|barricas?|cepas|organic|aniversario|in[eé]dita)\b/i;

/** Nombre del vino: el título, más la etiqueta cuando varias fichas comparten título. */
export function nombreBastida(titulo: string, etiqueta: string): string {
  const t = limpiarEspacios(titulo);
  const e = limpiarEspacios(etiqueta);
  // «Alceño» + «150 Aniversario» es otro vino que «Alceño Tinto»: la edición va en el nombre.
  if (/\baniversario\b/i.test(e) && !/\baniversario\b/i.test(t)) return `${t} ${e}`;
  return VARIANTE.test(e) && !CON_ESTILO.test(t) ? `${t} ${e}` : t;
}

/** «Jumilla», «D.O La Mancha», «Vino de la Tierra de Castilla», «España», «Varietal». */
export function denominacionBastida(origen: string | null): string | undefined {
  const o = limpiarEspacios(origen ?? "").replace(/\.$/, "");
  if (!o) return undefined;
  if (/^(espa[ñn]a|varietal\b.*)$/i.test(o)) return "Vino de España";
  if (/^vino de la tierra/i.test(o)) return o;
  // «D.O La mancha»: el detector espera el nombre con mayúsculas.
  const nombre = o.replace(/^d\.?\s?o\.?\s*/i, "").replace(/(^|\s)(\p{Ll})(?=\p{L}{2})/gu, (_, sp: string, l: string) => sp + l.toUpperCase());
  return `D.O. ${nombre}`;
}

/** Valor de un dato de `.caracteristicas`: el texto de su columna sin el `<h5>` de la etiqueta. */
function caracteristica(f: FichaAdaptador, etiqueta: RegExp): string | null {
  const h5 = f.$("#productos .caracteristicas h5").filter((_, el) => etiqueta.test(f.$(el).text().trim())).first();
  if (!h5.length) return null;
  const col = h5.parent().clone();
  col.find("h5, img").remove();
  return limpiarEspacios(col.text()) || null;
}

export function adaptadorTemaBastida(dominio: string, minimoVinos: number): AdaptadorSitio {
  return {
    dominios: [dominio],
    version: 2,
    modo: "completa",
    notas: "Cobertura 2026-12-09. Fichas `/product/<slug>/` sin h1 ni ficha técnica reconocible: 0 vinos con el genérico. Revisado a mano con todas las fichas en español.",
    rutas: {
      sitemaps: ["/product-sitemap.xml"],
      patronFicha: /^https:\/\/[^/]+\/product\/[a-z0-9-]+\/?$/,
      // Otros idiomas, la sangría y el bag-in-box (no son vinos con nombre propio).
      excluir: /\/(?:en|fr)\/|\/product\/(?:bib|[a-z-]*sangria)\/?$/,
    },
    selectores: { contenido: "#productos .productos-innerwrap", nombre: "#productos h4.titulo", imagen: "#productos img.imagen-principal", quitar: ".caracteristicas img" },
    // `patronFicha` ya limita a las fichas; alguna no tiene ninguna uva reconocible («Airen - Makaber»).
    evidenciasMin: 0,
    extraerVino: (f) => {
      const parcial: ParcialVino = { nombre: nombreBastida(texto(f, "#productos h4.titulo"), texto(f, "#productos h6.tipo")) };
      // El genérico lee el tipo del título de la página, sin la etiqueta («Barón de Beldón» + «Blanco»).
      if (f.vino.tipo == null) parcial.tipo = tipoDe(parcial.nombre!, "", []) ?? undefined;
      const den = denominacionBastida(caracteristica(f, /^origen$/i));
      if (den) parcial.denominacion = den;
      return parcial;
    },
    minimoVinos,
  };
}
