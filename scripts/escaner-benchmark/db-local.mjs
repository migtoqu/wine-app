// Copia local del catálogo en PGlite (Postgres en WASM, con pg_trgm y
// unaccent) para medir las funciones SQL de reconocimiento sin tocar
// producción. Se cargan las migraciones reales del reconocimiento tal cual
// (supabase/migrations/*identificar_etiqueta*.sql) sobre un esquema mínimo con
// las tablas que usan, y los datos se leen de producción en solo lectura una
// vez (catalogo-db.json en BENCH_DIR).
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { escribirJson, leerJson, RAIZ, ruta, sql } from "./lib.mjs";

const ESQUEMA = `
create schema extensions;
create extension pg_trgm with schema extensions;
create extension unaccent with schema extensions;
create role anon; create role authenticated;
create type public.tipo_vino as enum ('tinto', 'blanco', 'rosado', 'espumoso', 'generoso', 'dulce', 'naranja');
create function public.f_unaccent(text) returns text language sql immutable parallel safe strict set search_path = ''
  as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;
create function public.normalizar_busqueda(q text) returns text language sql immutable parallel safe strict set search_path = ''
  as $$ select public.f_unaccent(lower(btrim(regexp_replace(q, '\\s+', ' ', 'g')))) $$;
create table public.denominaciones (id uuid primary key, nombre text not null);
create table public.bodegas (id uuid primary key, nombre text not null, slug text not null);
create table public.bodega_nombres (bodega_id uuid not null references public.bodegas (id), nombre text not null);
create table public.vinos (
  id uuid primary key, bodega_id uuid not null references public.bodegas (id), nombre text not null,
  slug text not null, tipo public.tipo_vino not null, denominacion_id uuid references public.denominaciones (id),
  alias text[] not null default '{}'
);`;

async function datos() {
  if (existsSync(ruta("catalogo-db.json"))) return leerJson("catalogo-db.json");
  const d = {
    denominaciones: await sql("select id, nombre from public.denominaciones"),
    bodegas: await sql("select id, nombre, slug from public.bodegas"),
    bodega_nombres: await sql("select bodega_id, nombre from public.bodega_nombres"),
    vinos: await sql("select id, bodega_id, nombre, slug, tipo, denominacion_id, alias from public.vinos"),
  };
  await escribirJson("catalogo-db.json", d);
  return d;
}

// migraciones: nombres de fichero de supabase/migrations a aplicar en orden
// (por defecto todas las del reconocimiento de etiquetas). vacia: sin datos.
export async function abrirDb({ migraciones, vacia = false } = {}) {
  const db = await PGlite.create({ extensions: { pg_trgm, unaccent } });
  await db.exec(ESQUEMA);
  const d = vacia ? { denominaciones: [], bodegas: [], bodega_nombres: [], vinos: [] } : await datos();
  for (const tabla of ["denominaciones", "bodegas", "bodega_nombres", "vinos"]) {
    const filas = d[tabla];
    for (let i = 0; i < filas.length; i += 2000) {
      await db.query(
        `insert into public.${tabla} select * from json_populate_recordset(null::public.${tabla}, $1::json)`,
        [JSON.stringify(filas.slice(i, i + 2000))],
      );
    }
  }
  const dir = path.join(RAIZ, "supabase/migrations");
  const ficheros = migraciones ?? (await readdir(dir)).filter((f) => f.includes("identificar_etiqueta")).sort();
  for (const f of ficheros) await db.exec(await readFile(path.join(dir, f), "utf8"));
  await db.exec("analyze");
  return db;
}
