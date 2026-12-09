import { capitalizarSiMayusculas, limpiarEspacios } from "../../../lib/texto.ts";
import { extraerVariedades } from "../extraer.ts";
import { texto, tipoPorUvaPrincipal } from "./comun.ts";
import type { AdaptadorSitio, ParcialVino } from "./tipos.ts";

/**
 * U Mes U (Penedès: vinos D.O. Penedès y cavas D.O. Cava). Fichas `/es/vinos/<vino>/` y
 * `/es/cavas/<cava>/` (tipos de contenido propios, con su sitemap). Cabecera `.text-header`:
 * gama en `.cat-header` («CYGNUS»), nombre en el h1 («SADOR»), «DO Cava · 2022» en
 * `.subtitulo-header` y la añada de los vinos en `.detalle-tipo` («Orgánico · 2025»).
 * El genérico no llegaba a los cavas y descartaba las páginas sin prefijo de idioma (inglés).
 */
const adaptador: AdaptadorSitio = {
  dominios: ["umesu.wine"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-09. 8 vinos y 0 cavas con el genérico; la web tiene 8 + 8.",
  rutas: {
    sitemaps: ["/vinos-sitemap.xml", "/cavas-sitemap.xml"],
    patronFicha: /^https:\/\/www\.umesu\.wine\/es\/(?:vinos|cavas)\/[a-z0-9-]+\/?$/,
    // Solo español; la página que presenta juntos De Llevant y De Ponent no es una ficha.
    excluir: /umesu\.wine\/(?!es\/)|\/(?:de-llevant-de-ponent|anais|cygnus|rara-avis)\/?$/,
  },
  selectores: { nombre: ".text-header h1", quitar: ".age-gate, [class*=age-gate]" },
  evidenciasMin: 1,
  extraerVino: (f) => {
    // «CYGNUS», «RARA AVIS»; «GRAN RESERVA» es la categoría de Caelus, no una gama.
    const cat = texto(f, ".text-header .cat-header");
    const gama = /reserva|brut|cava/i.test(cat) ? "" : cat;
    const h1 = texto(f, ".text-header h1");
    if (!h1) return null;
    const bruto = limpiarEspacios(`${gama} ${h1}`);
    // «el vol de nit» viene en minúsculas: se trata como si viniera en mayúsculas.
    const p: ParcialVino = { nombre: capitalizarSiMayusculas(/\p{Lu}/u.test(bruto) ? bruto : bruto.toLocaleUpperCase("es")) };
    const sub = texto(f, ".text-header .subtitulo-header"); // «DO Cava · 2022», «DO PENEDÈS»
    const d = sub.match(/^D\.?O\.?\s+([^·]+)/i);
    if (d) p.denominacion = `D.O. ${capitalizarSiMayusculas(d[1]!.trim())}`;
    const anio = `${sub} ${texto(f, ".text-header .tipo")}`.match(/\b(20\d\d)\b/);
    if (anio) p.anio = Number(anio[1]);
    // Composición en barras (`.porcentaje`: «XAREL·LO» + «55%»), en spans que el genérico no lee.
    const barras = f.$(".composicion-full-container .porcentaje").toArray()
      .map((el) => `${f.$(el).find(".label").first().text()} ${f.$(el).find(".text-porcentaje").first().text()}`)
      .join(", ");
    const variedades = barras ? extraerVariedades(barras) : [];
    if (variedades.length) p.variedades = variedades;
    if (/\/cavas\//.test(f.url)) p.tipo = "espumoso";
    // «Vino Gris · Orgánico · 2025» (Dahlia): de garnacha negra pero pálido; en la app, rosado.
    else if (/vino gris|rosad/i.test(texto(f, ".text-header .tipo"))) p.tipo = "rosado";
    else if (f.vino.tipo == null) {
      const t = tipoPorUvaPrincipal(variedades.length ? variedades : f.vino.variedades);
      if (t) p.tipo = t;
    }
    return p;
  },
  minimoVinos: 14,
};
export default adaptador;
