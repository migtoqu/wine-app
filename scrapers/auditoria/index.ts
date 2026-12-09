// node scrapers/auditoria/index.ts INFORME.md [HALLAZGOS.json]
// Lee el catálogo (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) y escribe el informe de auditoría;
// el Markdown queda vacío si no hay nada que revisar.
import { writeFileSync } from "node:fs";
import { crearClienteDb, sinError, type ClienteDb } from "../lib/db.ts";
import { auditar, informe } from "./auditar.ts";

async function paginar<T>(que: string, pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let desde = 0; ; desde += 1000) {
    const filas = sinError(await pedir(desde, desde + 999), `leer ${que}`) ?? [];
    out.push(...filas);
    if (filas.length < 1000) return out;
  }
}

async function main(db: ClienteDb, salida: string, json: string | undefined) {
  const fuentes = new Map(sinError(await db.from("fuentes").select("id, slug"), "leer fuentes").map((f) => [f.id, f.slug]));
  const dos = sinError(await db.from("denominaciones").select("id, slug, nombre"), "leer denominaciones");
  const slugDo = new Map(dos.map((d) => [d.id, d.slug]));
  const variedades = sinError(await db.from("variedades_uva").select("nombre, sinonimos"), "leer variedades");
  const bodegas = await paginar("bodegas", (a, b) => db.from("bodegas").select("id, nombre, municipio, pais").order("id").range(a, b));
  const vinos = await paginar("vinos", (a, b) => db.from("vinos").select("id, nombre, bodega_id, tipo, denominacion_id, fuente_id").order("id").range(a, b));
  const hallazgos = auditar({
    bodegas,
    vinos: vinos.map((v) => ({
      id: v.id, nombre: v.nombre, bodegaId: v.bodega_id, tipo: v.tipo,
      denominacion: v.denominacion_id ? slugDo.get(v.denominacion_id) ?? null : null,
      fuente: v.fuente_id ? fuentes.get(v.fuente_id) ?? null : null,
    })),
    comunes: [...dos.map((d) => d.nombre), ...variedades.flatMap((v) => [v.nombre, ...v.sinonimos])],
  });
  writeFileSync(salida, informe(hallazgos));
  if (json) writeFileSync(json, JSON.stringify(hallazgos, null, 1));
  console.log(`${hallazgos.length} hallazgos en ${vinos.length} vinos y ${bodegas.length} bodegas`);
}

const [salida, json] = process.argv.slice(2);
if (!salida) throw new Error("uso: node scrapers/auditoria/index.ts INFORME.md [HALLAZGOS.json]");
await main(crearClienteDb(), salida, json);
