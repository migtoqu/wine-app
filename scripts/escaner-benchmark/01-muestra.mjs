// 1. Conjunto de prueba y catálogo de fotos.
//   - muestra.json: N fotos de botella al azar (semilla fija, un vino por foto).
//   - indice.json: todas las fotos de botella con enlace ok (para la vía D).
//   - catalogo.json: vinos con bodega, tipo y D.O. (para los informes).
//   - fotos/<id>.jpg: descarga normalizada (fondo blanco, ≤1600 px).
//   - movil/<id>.jpg: la misma foto «como de móvil» (fondo, giro, recorte,
//     luz, desenfoque, ruido, JPEG), para no medir solo packshots perfectos.
// Uso: node 01-muestra.mjs [--n 300] [--solo-muestra]
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import sharp from "sharp";
import { simularMovil } from "./movil.mjs";
import { enParalelo, escribirJson, ruta, semillaDe, sql } from "./lib.mjs";

const args = process.argv.slice(2);
const N = Number(args[args.indexOf("--n") + 1]) || 300;
const SOLO_MUESTRA = args.includes("--solo-muestra");
const SEMILLA = "escaner-2026-12";

const indice = await sql(`
  select i.id as imagen_id, i.url, a.vino_id
  from public.imagenes i
  join public.anadas a on a.id = i.anada_id
  where i.tipo = 'botella' and i.estado_enlace = 'ok'
  order by i.id`);

const catalogo = await sql(`
  select v.id, v.nombre, v.tipo, b.id as bodega_id, b.nombre as bodega, d.nombre as denominacion
  from public.vinos v
  join public.bodegas b on b.id = v.bodega_id
  left join public.denominaciones d on d.id = v.denominacion_id`);

// Muestra: orden pseudoaleatorio estable; una foto por vino.
const orden = [...indice].sort((a, b) =>
  semillaDe(SEMILLA + a.imagen_id) - semillaDe(SEMILLA + b.imagen_id));
const vistos = new Set();
const candidatos = [];
for (const f of orden) {
  if (vistos.has(f.vino_id)) continue;
  vistos.add(f.vino_id);
  candidatos.push(f);
}

await mkdir(ruta("fotos"), { recursive: true });
await mkdir(ruta("movil"), { recursive: true });

async function descargar(f) {
  const destino = ruta("fotos", `${f.imagen_id}.jpg`);
  if (existsSync(destino)) return true;
  try {
    const r = await fetch(f.url, {
      headers: { "user-agent": "Mozilla/5.0 (Macintosh) wine-app-benchmark", accept: "image/*" },
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) return false;
    const buf = Buffer.from(await r.arrayBuffer());
    const img = await sharp(buf, { failOn: "none" })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 92 })
      .toBuffer();
    await writeFile(destino, img);
    return true;
  } catch {
    return false;
  }
}

// Muestra: se recorren candidatos hasta tener N descargas buenas.
const muestra = [];
for (let i = 0; i < candidatos.length && muestra.length < N; i += 24) {
  const lote = candidatos.slice(i, i + 24);
  const ok = await enParalelo(lote, 8, descargar);
  lote.forEach((f, k) => ok[k] && muestra.length < N && muestra.push(f));
  process.stdout.write(`\rmuestra ${muestra.length}/${N}`);
}
console.log();
for (const f of muestra) {
  const destino = ruta("movil", `${f.imagen_id}.jpg`);
  if (!existsSync(destino)) await simularMovil(ruta("fotos", `${f.imagen_id}.jpg`), destino, semillaDe(f.imagen_id));
}
await escribirJson("muestra.json", muestra);
await escribirJson("catalogo.json", catalogo);

if (!SOLO_MUESTRA) {
  let hechas = 0;
  const ok = await enParalelo(indice, 8, async (f) => {
    const r = await descargar(f);
    if (++hechas % 100 === 0) process.stdout.write(`\ríndice ${hechas}/${indice.length}`);
    return r;
  });
  console.log();
  await escribirJson("indice.json", indice.filter((_, k) => ok[k]));
  console.log(`índice: ${ok.filter(Boolean).length}/${indice.length} fotos descargadas`);
}
console.log(`muestra: ${muestra.length} fotos · catálogo: ${catalogo.length} vinos`);
