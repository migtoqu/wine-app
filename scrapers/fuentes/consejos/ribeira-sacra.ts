// C.R.D.O. Ribeira Sacra (ribeirasacra.org, web propia): «Listado de bodegas» ofrece el listado
// completo en CSV (/bodegas_csv.php?idioma=es, UTF-8, `;`): nombre, subzona, dirección en una línea
// («Bolmente s/n.  27425 Sober (Lugo)»), coordenadas, teléfonos separados por « // », fax, email, web,
// superficie, producción, marcas y variedades. Una sola petición y sin fichas: la propia entrada es la ficha.
// Las cabeceras traen entidades rotas («DIRECCI&OACUTE;N», con un `;` de más): se quitan y las columnas
// se buscan por prefijo. La dirección se lee sin colapsar espacios: la calle acaba en «.» + dos espacios.
import type { Contexto } from "../../lib/ejecucion.ts";
import { puntoEnEspana, type Punto } from "../../lib/geo.ts";
import { claveTexto, limpiarEspacios, textoONull } from "../../lib/texto.ts";
import { primerTelefono } from "./costers-segre.ts";
import { camposCsv } from "./penedes.ts";
import type { DefinicionConsejo, EntradaListado } from "./comun/tipos.ts";

export const SLUG_FUENTE = "cr-ribeira-sacra";
export const BASE = "http://ribeirasacra.org";
export const URL_LISTADO = `${BASE}/listado-bodegas/es`;
export const URL_CSV = `${BASE}/bodegas_csv.php?idioma=es`;

const t = (s: string | undefined | null) => textoONull(limpiarEspacios(s ?? ""));

/**
 * «Bolmente s/n.  27425 Sober (Lugo)», «27528.  Carballedo  (Lugo)», «Corvelle, Proendos.   Sober (Lugo)»
 * o «Siós de Abaixo s/n.  27450 Pantón ()» → calle, CP, municipio y provincia (paréntesis vacíos = null).
 */
export function partirDireccion(texto: string | null): {
  direccion: string | null; cp: string | null; municipio: string | null; provincia: string | null;
} {
  const sinDatos = { direccion: null, cp: null, municipio: null, provincia: null };
  if (!texto) return sinDatos;
  const prov = /\(([^()]*)\)\s*$/.exec(texto);
  const provincia = t(prov?.[1]);
  const resto = prov ? texto.slice(0, prov.index) : texto;
  // La calle acaba en el último punto seguido de espacios; lo que sigue es «[CP] municipio».
  const corte = /^(.*?)\.\s{2,}(.*)$/s.exec(resto);
  const calle = corte ? corte[1]! : resto;
  const cola = corte ? corte[2]! : "";
  const cp = /\b(\d{5})\b/.exec(cola)?.[1] ?? (/^\s*(\d{5})\.?\s*$/.exec(calle)?.[1] ?? (corte ? null : /\b(\d{5})\b/.exec(calle)?.[1]) ?? null);
  const municipio = corte ? t(cola.replace(/\b\d{5}\b\.?/, "")) : null;
  // Si solo hay CP delante («27528.  Carballedo»), la «calle» es el propio CP: no es dirección.
  const direccion = t(calle.replace(/[.,\s]+$/, ""));
  return { direccion: direccion && /^\d{5}$/.test(direccion) ? null : direccion, cp, municipio, provincia };
}

export function ubicacionDe(lat: string | undefined, lng: string | undefined): Punto | null {
  const p = { lat: Number(lat?.replace(",", ".")), lng: Number(lng?.replace(",", ".")) };
  return Number.isFinite(p.lat) && Number.isFinite(p.lng) && puntoEnEspana(p) ? p : null;
}

/** Marcas separadas por «,» o «,,» («Algueira,, Algueira Amaral,, …»). */
export function partirMarcas(texto: string | null): string[] {
  return (texto ?? "").split(/,+/).map((m) => limpiarEspacios(m)).filter(Boolean);
}

export function slugDe(nombre: string): string {
  return claveTexto(nombre).replace(/ /g, "-");
}

function webDe(texto: string | null): string | null {
  const v = t(texto);
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `http://${v}`;
}

export function parsearCsv(texto: string, url = URL_LISTADO): EntradaListado[] {
  const lineas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const iCab = lineas.findIndex((l) => claveTexto(l).startsWith("nombre bodega"));
  if (iCab < 0) throw new Error("CSV de la D.O. Ribeira Sacra sin la columna «NOMBRE BODEGA»: ¿ha cambiado el formato?");
  const cab = camposCsv(lineas[iCab]!.replace(/&[A-Za-z]+;/g, "")).map((c) => claveTexto(c));
  const col = (prefijo: string) => cab.findIndex((c) => c.startsWith(prefijo));
  const [iNombre, iZona, iDir, iLat, iLng, iTel, iEmail, iWeb, iSup, iProd, iMarcas, iUvas] =
    ["nombre", "zona", "direcci", "latitud", "longitud", "tel", "email", "web", "superficie", "produc", "marcas", "variedades"].map(col);
  if (iDir < 0 || iLat < 0) throw new Error("CSV de la D.O. Ribeira Sacra sin dirección o coordenadas: ¿ha cambiado el formato?");
  const out: EntradaListado[] = [];
  const vistos = new Set<string>();
  for (const linea of lineas.slice(iCab + 1)) {
    const f = camposCsv(linea);
    const v = (i: number | undefined) => (i !== undefined && i >= 0 ? t(f[i]) : null);
    const nombre = v(iNombre);
    if (!nombre) continue;
    const slug = slugDe(nombre);
    if (vistos.has(slug)) continue;
    vistos.add(slug);
    const d = partirDireccion(iDir !== undefined && iDir >= 0 ? f[iDir] ?? null : null);
    const email = v(iEmail)?.toLowerCase() ?? null;
    out.push({
      url: `${url}#${slug}`,
      datos: {
        id_externo: `slug:${slug}`,
        nombre,
        direccion: d.direccion,
        codigo_postal: d.cp,
        municipio: d.municipio,
        provincia_texto: d.provincia,
        ubicacion: ubicacionDe(f[iLat!], f[iLng!]),
        web: webDe(v(iWeb)),
        telefono: primerTelefono(v(iTel)),
        email: email && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? email : null,
        marcas: partirMarcas(v(iMarcas)),
        extra: {
          ...(v(iZona) ? { subzona: v(iZona)!.replace(/^subzona de\s+/i, "") } : {}),
          ...(v(iSup) ? { superficie: v(iSup) } : {}),
          ...(v(iProd) ? { produccion: v(iProd) } : {}),
          ...(v(iUvas) ? { variedades: v(iUvas)!.split(/,\s*/).filter(Boolean) } : {}),
        },
      },
    });
  }
  return out;
}

export const consejoRibeiraSacra: DefinicionConsejo = {
  slug: SLUG_FUENTE,
  denominacion: { slug: "ribeira-sacra", nombre: "Ribeira Sacra" },
  urlsRobots: [URL_LISTADO, URL_CSV],
  async listar(ctx: Contexto) {
    return parsearCsv((await ctx.http.get(URL_CSV)).texto);
  },
};
