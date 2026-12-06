// Catálogo con el que emparejan los certámenes (Concours Mondial, Decanter…): bodegas con sus
// marcas del C.R., vinos con su D.O. y supresiones del admin; o una instantánea JSON en dry-run.
import { readFile } from "node:fs/promises";
import { bodegaCatalogoDeFila, COLUMNAS_EMPAREJAR_BODEGA, type BodegaCatalogo } from "../emparejamiento/entidades.ts";
import { aSupresionBodega, aSupresionVino, cargarSupresiones } from "./consolidacion/supresiones.ts";
import { sinError, type ClienteDb } from "./db.ts";
import { cargarMarcasCR } from "./marcas.ts";
import { EmparejadorPremios, type VinoPremiable } from "./premios.ts";

async function todas<T>(leer: (desde: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, que: string): Promise<T[]> {
  const out: T[] = [];
  for (let d = 0; ; d += 1000) {
    const filas = sinError(await leer(d), que) ?? [];
    out.push(...filas);
    if (filas.length < 1000) return out;
  }
}

/** Catálogo de la BD: bodegas (con marcas del C.R.), vinos con su D.O. y supresiones. */
export async function catalogoDeBd(db: ClienteDb): Promise<{ emp: EmparejadorPremios; vinos: string[] }> {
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
  const emp = new EmparejadorPremios(bodegas, vinos, {
    bodegas: supB.map(aSupresionBodega).filter((x) => x !== null),
    vinos: supV.map(aSupresionVino).filter((x) => x !== null),
  });
  return { emp, vinos: vinos.map((v) => v.id) };
}

/** `--bodegas`: instantánea `{ bodegas: BodegaCatalogo[], vinos: VinoPremiable[] }` (dry-run). */
export async function catalogoDeJson(ruta: string): Promise<EmparejadorPremios> {
  const json = JSON.parse(await readFile(ruta, "utf8")) as { bodegas?: BodegaCatalogo[]; vinos?: VinoPremiable[] };
  return new EmparejadorPremios(json.bodegas ?? [], json.vinos ?? []);
}
