// Catálogo con el que emparejan los certámenes (Concours Mondial, Decanter…): bodegas con sus
// marcas del C.R., vinos con su D.O. y supresiones del admin; o una instantánea JSON en dry-run.
import { readFile } from "node:fs/promises";
import { bodegaCatalogoDeFila, COLUMNAS_EMPAREJAR_BODEGA, type BodegaCatalogo } from "../emparejamiento/entidades.ts";
import { aSupresionBodega, aSupresionVino, cargarSupresiones } from "./consolidacion/supresiones.ts";
import { sinError, type ClienteDb } from "./db.ts";
import { cargarMarcasCR } from "./marcas.ts";
import { EmparejadorPremios, type VinoPremiable } from "./premios.ts";
import type { NombresCatalogo } from "./resenas.ts";

async function todas<T>(leer: (desde: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, que: string): Promise<T[]> {
  const out: T[] = [];
  for (let d = 0; ; d += 1000) {
    const filas = sinError(await leer(d), que) ?? [];
    out.push(...filas);
    if (filas.length < 1000) return out;
  }
}

/** Catálogo de la BD: bodegas (con marcas del C.R.), vinos con su D.O. y supresiones. */
export async function catalogoDeBd(db: ClienteDb): Promise<{ emp: EmparejadorPremios; vinos: string[]; nombres: NombresCatalogo }> {
  const [filasB, filasV, marcas, supB, supV] = await Promise.all([
    todas((d) => db.from("bodegas").select(COLUMNAS_EMPAREJAR_BODEGA).order("id").range(d, d + 999), "leer bodegas"),
    todas((d) => db.from("vinos").select("id, bodega_id, nombre, tipo, crianza, alias, denominacion:denominaciones(nombre)").order("id").range(d, d + 999), "leer vinos"),
    cargarMarcasCR(db),
    cargarSupresiones(db, "bodega"),
    cargarSupresiones(db, "vino"),
  ]);
  const bodegas = filasB.map((b) => ({ ...bodegaCatalogoDeFila(b), marcas: marcas.get(b.id) ?? [] }));
  const vinos: VinoPremiable[] = filasV.map((v) => ({
    id: v.id, bodegaId: v.bodega_id, nombre: v.nombre, tipo: v.tipo, crianza: v.crianza, alias: v.alias,
    denominacion: (v.denominacion as { nombre: string } | null)?.nombre ?? null,
  }));
  // Nombres de cada bodega y vino (para comprobar una reseña: lib/resenas.ts).
  const nombres: NombresCatalogo = { vino: new Map(), bodega: new Map() };
  for (const v of vinos) nombres.vino.set(v.id, [v.nombre, ...(v.alias ?? [])]);
  for (const b of bodegas) nombres.bodega.set(b.id, [b.nombre, ...(b.marcas ?? [])]);
  const alternativos = await todas(
    (d) => db.from("bodega_nombres").select("bodega_id, nombre").order("id").range(d, d + 999),
    "leer nombres de bodega",
  );
  for (const n of alternativos) nombres.bodega.get(n.bodega_id)?.push(n.nombre);
  const emp = new EmparejadorPremios(bodegas, vinos, {
    bodegas: supB.map(aSupresionBodega).filter((x) => x !== null),
    vinos: supV.map(aSupresionVino).filter((x) => x !== null),
  });
  return { emp, vinos: vinos.map((v) => v.id), nombres };
}

/** `--bodegas`: instantánea `{ bodegas: BodegaCatalogo[], vinos: VinoPremiable[] }` (dry-run). */
export async function catalogoDeJson(ruta: string): Promise<EmparejadorPremios> {
  return (await catalogoDeJsonConNombres(ruta)).emp;
}

/** Igual que `catalogoDeJson`, con los nombres de bodegas y vinos. */
export async function catalogoDeJsonConNombres(ruta: string): Promise<{ emp: EmparejadorPremios; nombres: NombresCatalogo }> {
  const json = JSON.parse(await readFile(ruta, "utf8")) as { bodegas?: BodegaCatalogo[]; vinos?: VinoPremiable[] };
  return { emp: new EmparejadorPremios(json.bodegas ?? [], json.vinos ?? []), nombres: nombresDeCatalogo(json.bodegas ?? [], json.vinos ?? []) };
}

/** Nombres de un catálogo en memoria (sin los nombres alternativos de `bodega_nombres`). */
export function nombresDeCatalogo(bodegas: BodegaCatalogo[], vinos: VinoPremiable[]): NombresCatalogo {
  return {
    vino: new Map(vinos.map((v) => [v.id, [v.nombre, ...(v.alias ?? [])]])),
    bodega: new Map(bodegas.map((b) => [b.id, [b.nombre, ...(b.marcas ?? [])]])),
  };
}
