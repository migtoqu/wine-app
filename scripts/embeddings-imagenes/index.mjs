// Embeddings de las fotos de botella del catálogo para la búsqueda por imagen
// del escáner (public.imagenes_embeddings, función identificar_por_imagen).
//
// Para cada foto de botella con enlace ok que aún no tenga embedding (o cuya
// URL o modelo hayan cambiado): la descarga, la normaliza como en el banco de
// pruebas (≤1600 px, fondo blanco), calcula el embedding con SigLIP base en
// fp32 (el navegador usa la versión q4 del mismo modelo: ver
// src/lib/identificar/imagen.ts) y lo sube normalizado.
//
// Uso (lo lanza .github/workflows/embeddings-imagenes.yml):
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node index.mjs [--limite N] [--presupuesto-min M] [--dry-run]
import { AutoProcessor, RawImage, SiglipVisionModel } from "@huggingface/transformers";
import sharp from "sharp";

// Mismo modelo y revisión que el navegador (src/lib/identificar/imagen.ts).
export const MODELO = "Xenova/siglip-base-patch16-224";
export const REVISION = "4649052661e53c7000355844105f8a1792088239";
const ETIQUETA = `${MODELO}@${REVISION.slice(0, 7)}:fp32`;

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const LIMITE = Number(opt("--limite", 0)) || Infinity;
const PRESUPUESTO_MS = (Number(opt("--presupuesto-min", 0)) || Infinity) * 60_000;
const DRY_RUN = args.includes("--dry-run");

const URL_BASE = process.env.SUPABASE_URL;
const CLAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_BASE || !CLAVE) throw new Error("Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY");
const cabeceras = { apikey: CLAVE, authorization: `Bearer ${CLAVE}`, "content-type": "application/json" };

async function leerTodo(ruta) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await fetch(`${URL_BASE}/rest/v1/${ruta}`, {
      headers: { ...cabeceras, range: `${desde}-${desde + 999}`, "range-unit": "items" },
    });
    if (!r.ok) throw new Error(`${ruta}: ${r.status} ${await r.text()}`);
    const lote = await r.json();
    filas.push(...lote);
    if (lote.length < 1000) return filas;
  }
}

async function subir(filas) {
  if (DRY_RUN || filas.length === 0) return;
  const r = await fetch(`${URL_BASE}/rest/v1/imagenes_embeddings?on_conflict=imagen_id`, {
    method: "POST",
    headers: { ...cabeceras, prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(filas),
  });
  if (!r.ok) throw new Error(`subir: ${r.status} ${await r.text()}`);
}

const t0 = Date.now();
const imagenes = await leerTodo("imagenes?select=id,url&tipo=eq.botella&estado_enlace=eq.ok&order=id");
const hechas = new Map(
  (await leerTodo("imagenes_embeddings?select=imagen_id,url,modelo")).map((e) => [e.imagen_id, e]),
);
const pendientes = imagenes
  .filter((i) => {
    const e = hechas.get(i.id);
    return !e || e.url !== i.url || e.modelo !== ETIQUETA;
  })
  .slice(0, LIMITE);
console.log(`${imagenes.length} fotos de botella · ${hechas.size} con embedding · ${pendientes.length} por calcular`);

const processor = await AutoProcessor.from_pretrained(MODELO, { revision: REVISION });
const model = await SiglipVisionModel.from_pretrained(MODELO, { revision: REVISION, dtype: "fp32" });

async function descargar(url) {
  const r = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; wine-app-embeddings)", accept: "image/*" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const jpg = await sharp(Buffer.from(await r.arrayBuffer()), { failOn: "none" })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 92 })
    .toBuffer();
  return RawImage.fromBlob(new Blob([jpg], { type: "image/jpeg" }));
}

async function embedding(img) {
  const out = await model(await processor(img));
  const v = Array.from(out.pooler_output.data);
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => Number((x / n).toFixed(6)));
}

let ok = 0;
let fallos = 0;
let lote = [];
// Descargas por delante (8 a la vez); el modelo, de una en una.
const enCurso = new Map();
const pedir = (k) => {
  if (k < pendientes.length && !enCurso.has(k)) enCurso.set(k, descargar(pendientes[k].url).catch((e) => e));
};
for (let k = 0; k < Math.min(8, pendientes.length); k++) pedir(k);
for (let k = 0; k < pendientes.length; k++) {
  if (Date.now() - t0 > PRESUPUESTO_MS) {
    console.log("Presupuesto de tiempo agotado: el resto, en la próxima ejecución.");
    break;
  }
  const img = await enCurso.get(k);
  enCurso.delete(k);
  pedir(k + 8);
  const f = pendientes[k];
  if (img instanceof Error) {
    fallos++;
    continue;
  }
  try {
    lote.push({ imagen_id: f.id, url: f.url, modelo: ETIQUETA, embedding: `[${(await embedding(img)).join(",")}]` });
    ok++;
  } catch {
    fallos++;
  }
  if (lote.length >= 100) {
    await subir(lote);
    lote = [];
    console.log(`${ok} subidos · ${fallos} fallos · ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}
await subir(lote);
console.log(`Hecho: ${ok} embeddings${DRY_RUN ? " (dry-run, sin subir)" : ""} · ${fallos} fotos que no se pudieron leer · ${Math.round((Date.now() - t0) / 1000)} s`);
