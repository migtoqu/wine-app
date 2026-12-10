import type { AdaptadorSitio, FichaAdaptador } from "./tipos.ts";

const PEQUENAS = new Set(["de", "del", "la", "las", "los", "y"]);
const titulo = (s: string) =>
  s
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && PEQUENAS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");

/**
 * Nombre del vino: el h1 trae la marca partida con `<br>` («Conde<br>Valdemar») y, en algunas
 * fichas, el vino va en el primer h2 («CRIANZA», «FINCA ALTO CANTABRIA»); «BY VALDEMAR» no cuenta.
 */
export function nombreValdemar($: FichaAdaptador["$"]): string | null {
  const limpio = (sel: ReturnType<typeof $>) => {
    sel.find("br").replaceWith(" ");
    return sel.text().replace(/\s+/g, " ").trim();
  };
  const h1 = limpio($("h1").first());
  if (!h1) return null;
  const marca = h1
    .split(" ")
    .map((w) => (/^[a-záéíóúñ]{4,}$/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
  const h2 = limpio($("h2").first());
  return h2 && !/^by valdemar$/i.test(h2) && !/suscr[ií]bete/i.test(h2) ? `${marca} ${titulo(h2)}` : marca;
}

/**
 * Bodegas Valdemar (Oyón, D.O.Ca. Rioja; Fincas Valdemacuco en D.O. Ribera del Duero). Fichas en
 * `/vinos-valdemar/<vino>/` y `/vinos-ribera-de-duero/<vino>/`, listadas en `page-sitemap.xml`.
 * Valdemar Estates (`/vinos-valdemar-estates/`) es su bodega de Walla Walla (EE. UU.): no entra.
 */
/** Tipo por el nombre cuando la ficha no lo dice: todos sus tintos son «Crianza», «Reserva», «Roble»… */
export function tipoValdemar(nombre: string): "espumoso" | "rosado" | "blanco" | "tinto" {
  if (/espumoso/i.test(nombre)) return "espumoso";
  if (/ros[ée]/i.test(nombre)) return "rosado";
  if (/blanc|finca alto cantabria/i.test(nombre)) return "blanco";
  return "tinto";
}

const adaptador: AdaptadorSitio = {
  dominios: ["valdemarfamily.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-10. El genérico solo daba 3 vinos (nombres del h1 partidos con <br>, fichas sin ficha técnica); fuera la copia en inglés y Valdemar Estates (EE. UU.).",
  rutas: {
    sitemaps: ["/page-sitemap.xml"],
    patronFicha: /^https:\/\/valdemarfamily\.com\/vinos-(?:valdemar|ribera-de-duero)\/[a-z0-9-]+\/?$/,
  },
  // Las fichas de Conde Valdemar (Crianza, Reserva, Rosé…) no traen ficha técnica, solo una nota y
  // un PDF: cuentan igual, con el tipo deducido del nombre.
  evidenciasMin: 0,
  extraerVino: (f) => {
    const nombre = nombreValdemar(f.$) ?? f.vino.nombre;
    // Sin tipo, o espumoso leído como blanco/rosado por el genérico: manda el nombre.
    const tipo = !f.vino.tipo || /espumoso/i.test(nombre) ? tipoValdemar(nombre) : f.vino.tipo;
    return {
      nombre,
      tipo,
      denominacion: /\/vinos-ribera-de-duero\//.test(f.url) ? "D.O. Ribera del Duero" : "D.O.Ca. Rioja",
    };
  },
  minimoVinos: 15,
};
export default adaptador;
