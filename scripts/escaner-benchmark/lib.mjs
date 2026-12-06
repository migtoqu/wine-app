// Utilidades comunes del banco de pruebas del escáner.
// Datos (fotos, OCR, resultados) en BENCH_DIR: por defecto .datos/ junto a este
// fichero (no se versiona). Las consultas van a la base de datos de producción
// en modo solo lectura con la CLI de Supabase (`supabase login` hecho).
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
export const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(AQUI, "../..");
export const DATOS = path.resolve(process.env.BENCH_DIR ?? path.join(AQUI, ".datos"));
export const PROYECTO = process.env.SUPABASE_PROJECT_REF ?? "mvatmmdifnmqnxikgatp";

export function ruta(...p) {
  return path.join(DATOS, ...p);
}

export async function leerJson(nombre) {
  return JSON.parse(await readFile(ruta(nombre), "utf8"));
}

export async function escribirJson(nombre, datos) {
  await mkdir(path.dirname(ruta(nombre)), { recursive: true });
  await writeFile(ruta(nombre), JSON.stringify(datos, null, 1));
}

function supabaseBin() {
  for (const d of [RAIZ, path.resolve(RAIZ, "../../..")]) {
    const b = path.join(d, "node_modules/.bin/supabase");
    if (existsSync(b)) return b;
  }
  return "supabase";
}

// SQL de solo lectura contra producción → filas.
export async function sql(query) {
  const dir = await mkdtemp(path.join(tmpdir(), "escaner-sql-"));
  const f = path.join(dir, "q.sql");
  await writeFile(f, query);
  try {
    const { stdout } = await run(
      supabaseBin(),
      ["db", "query", `--remote=${PROYECTO}`, "--read-only", "--output-format", "json", "-f", f],
      { maxBuffer: 512 * 1024 * 1024, cwd: RAIZ },
    );
    const i = stdout.indexOf("{");
    return JSON.parse(stdout.slice(i)).rows;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function enParalelo(items, n, fn) {
  let i = 0;
  const out = new Array(items.length);
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    }),
  );
  return out;
}

// Generador pseudoaleatorio con semilla (mulberry32), para que las fotos
// «de móvil» simuladas sean siempre las mismas.
export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function semillaDe(texto) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// top-1 / top-3 de una lista de resultados [{vino_id}] frente al vino correcto.
// bodegaDe (opcional): vino_id → bodega_id, para medir también si al menos
// la bodega del primer resultado es la buena.
export function puntuar(casos, resultados, bodegaDe) {
  let t1 = 0;
  let t3 = 0;
  let b1 = 0;
  let vacios = 0;
  for (const c of casos) {
    const r = (resultados[c.imagen_id] ?? []).map((x) => x.vino_id);
    if (r.length === 0) vacios++;
    if (r[0] === c.vino_id) t1++;
    if (r.slice(0, 3).includes(c.vino_id)) t3++;
    if (bodegaDe && r[0] && bodegaDe.get(r[0]) === bodegaDe.get(c.vino_id)) b1++;
  }
  const n = casos.length;
  return { n, top1: t1 / n, top3: t3 / n, bodega1: b1 / n, sinResultado: vacios / n };
}

export async function bodegas() {
  return new Map((await leerJson("catalogo.json")).map((v) => [v.id, v.bodega_id]));
}

export function pct(x) {
  return `${(x * 100).toFixed(1)} %`;
}
