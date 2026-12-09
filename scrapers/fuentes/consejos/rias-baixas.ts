// D.O. Rías Baixas desde la Ruta do Viño Rías Baixas (rutadelvinoriasbaixas.com, WordPress + Elementor).
// El consejo regulador (doriasbaixas.com) responde 403 a los bots, y no se elude: la Ruta publica sus
// socios en la API de WordPress (`/wp-json/wp/v2/members`, tipo «bodega» en la taxonomía `member_type`)
// con su concello y subzona, y cada ficha /socios/<slug>/ trae «Dirección», «Teléfono», «Web» y «Email»
// en cajas de icono (`.elementor-icon-box-content`: título h3 + párrafo). Solo esos hechos; nunca la
// descripción, los horarios ni las experiencias. Son las bodegas visitables de la D.O. (unas 45), no
// todas: lo justo para que Granbazán, Terras Gauda o Martín Códax tengan su D.O. y su web.
import * as cheerio from "cheerio";
import type { Contexto } from "../../lib/ejecucion.ts";
import { limpiarEspacios, textoONull } from "../../lib/texto.ts";
import type { DefinicionConsejo, EntradaListado, FichaConsejo } from "./comun/tipos.ts";

export const SLUG_FUENTE = "ruta-vino-rias-baixas";
export const BASE = "https://rutadelvinoriasbaixas.com";
export const URL_SOCIOS = `${BASE}/wp-json/wp/v2/members?per_page=100&_fields=id,slug,link,title,class_list`;
export const URL_CONCELLOS = `${BASE}/wp-json/wp/v2/municipality?per_page=100&_fields=slug,name`;

const t = (s: string | undefined | null) => textoONull(limpiarEspacios(s ?? ""));

interface Socio {
  id: number;
  slug: string;
  link: string;
  title: { rendered: string };
  class_list: string[] | Record<string, string>;
}

const decodificar = (s: string) => cheerio.load(`<p>${s}</p>`)("p").text();

/** Socios de tipo bodega → entradas del listado (concello y subzona por las clases de la taxonomía). */
export function parsearSocios(socios: Socio[], concellos: Map<string, string>): EntradaListado[] {
  const out: EntradaListado[] = [];
  for (const s of socios) {
    const clases = Array.isArray(s.class_list) ? s.class_list : Object.values(s.class_list ?? {});
    if (!clases.includes("member_type-bodega")) continue;
    const concello = clases.find((c) => c.startsWith("municipality-"))?.slice("municipality-".length);
    const subzona = clases.find((c) => c.startsWith("subregion-"))?.slice("subregion-".length);
    const url = new URL(s.link, BASE);
    if (url.hostname !== new URL(BASE).hostname || !/^\/socios\/[a-z0-9-]+\/?$/.test(url.pathname)) continue;
    out.push({
      url: url.href,
      datos: {
        id_externo: `id:${s.id}`,
        nombre: t(decodificar(s.title.rendered)) ?? undefined,
        municipio: (concello && concellos.get(concello)) ?? null,
        extra: subzona ? { subzona } : {},
      },
    });
  }
  return out;
}

/** «Lugar de tremoedo ,46 CP 36328 Vilanova de arousa» → calle y CP (el concello viene de la taxonomía). */
export function partirDireccion(texto: string | null): { direccion: string | null; cp: string | null } {
  if (!texto) return { direccion: null, cp: null };
  const cp = /\b(36\d{3}|15\d{3})\b/.exec(texto)?.[1] ?? null;
  const calle = cp ? texto.slice(0, texto.indexOf(cp)).replace(/\bC\.?\s?P\.?\s*$/i, "") : texto;
  return { direccion: t(calle.replace(/\s+,/g, ",").replace(/[,\s-]+$/, "")), cp };
}

export function parsearFicha(html: string, entrada: EntradaListado): FichaConsejo {
  const $ = cheerio.load(html);
  const campos = new Map<string, { texto: string | null; href: string | null }>();
  $(".elementor-icon-box-content").each((_, el) => {
    const titulo = t($(el).find(".elementor-icon-box-title").first().text())?.toLowerCase();
    if (!titulo || campos.has(titulo)) return;
    // El valor es todo lo que sigue al título: teléfonos y emails van en <div> que cierran el <p> al parsear.
    const caja = $(el).clone();
    caja.find(".elementor-icon-box-title").remove();
    campos.set(titulo, { texto: t(caja.find("a[href^='tel:']").map((_, a) => $(a).text()).get().join(" / ") || caja.text()), href: caja.find("a[href^='http']").first().attr("href") ?? null });
  });
  // El teléfono y la web a veces van como enlaces fuera del párrafo: se toman de los `tel:` / `mailto:` de la ficha.
  const enlaces = $("main a[href], .elementor a[href]").toArray().map((a) => $(a).attr("href")!.trim());
  const nombre = entrada.datos.nombre ?? t($("h1").first().text());
  if (!nombre) throw new Error(`Ficha sin nombre: ${entrada.url}`);

  const dir = partirDireccion(campos.get("dirección")?.texto ?? campos.get("direccion")?.texto ?? null);
  const telTexto = campos.get("teléfono")?.texto ?? campos.get("telefono")?.texto ?? null;
  const tel = /(?:\+34\s?)?[6789]\d{2}(?:[\s.]?\d){6}/.exec(telTexto ?? "")?.[0] ?? null;
  const webCampo = campos.get("web");
  const webTexto = webCampo?.href ?? /(?:https?:\/\/)?(?:www\.)?[a-z0-9ñ-]+(?:\.[a-z0-9ñ-]+)*\.[a-z]{2,}\S*/i.exec(webCampo?.texto ?? "")?.[0] ?? null;
  const web = webTexto ? (/^https?:\/\//i.test(webTexto) ? webTexto : `https://${webTexto}`) : null;
  const emailTexto = campos.get("email")?.texto ?? enlaces.find((h) => h.startsWith("mailto:"))?.slice(7) ?? null;
  const email = /[^\s@/]+@[^\s@/]+\.[a-z]{2,}/i.exec(emailTexto ?? "")?.[0].toLowerCase() ?? null;
  const accesible = campos.get("¿es accesible?")?.texto;

  return {
    url: entrada.url,
    id_externo: entrada.datos.id_externo!,
    nombre,
    direccion: dir.direccion,
    codigo_postal: dir.cp,
    municipio: entrada.datos.municipio ?? null,
    provincia_texto: null,
    ubicacion: null,
    web: web && !/rutadelvinoriasbaixas|facebook|instagram|twitter|x\.com|youtube/i.test(web) ? web : null,
    telefono: tel ? limpiarEspacios(tel) : null,
    // El email genérico de la Ruta (pie de página) no es de la bodega.
    email: email && !email.endsWith("@rutadelvinoriasbaixas.com") ? email : null,
    marcas: [],
    // Socio de la Ruta del Vino = bodega visitable.
    enoturismo: true,
    extra: { ...(entrada.datos.extra ?? {}), ...(accesible ? { accesible: /^s[ií]/i.test(accesible) } : {}) },
  };
}

export const consejoRiasBaixas: DefinicionConsejo = {
  slug: SLUG_FUENTE,
  denominacion: { slug: "rias-baixas", nombre: "Rías Baixas" },
  urlsRobots: [URL_SOCIOS, `${BASE}/socios/bodegas-granbazan/`],
  async listar(ctx: Contexto) {
    const concellos = new Map<string, string>();
    for (const c of JSON.parse((await ctx.http.get(URL_CONCELLOS)).texto) as { slug: string; name: string }[]) concellos.set(c.slug, decodificar(c.name));
    const socios: Socio[] = [];
    for (let pagina = 1; pagina <= 5; pagina++) {
      const lote = JSON.parse((await ctx.http.get(`${URL_SOCIOS}&page=${pagina}`)).texto) as Socio[];
      socios.push(...lote);
      if (lote.length < 100) break;
    }
    return parsearSocios(socios, concellos);
  },
  parsearFicha,
};
