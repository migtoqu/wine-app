// 8. OCR con PaddleOCR (alternativa a tesseract en la vía B). Usa
// ppu-paddle-ocr, que corre el mismo modelo ONNX en Node y en el navegador
// (onnxruntime-web), así que lo medido aquí es lo que haría la app en el móvil.
// Foto reducida a ≤1600 px como en la app, en color (Paddle no necesita el
// paso a grises), y el mismo limpiarTextoOcr() que usa la app.
// Salida: ocr-<variante>-paddle-<modelo>.json { imagen_id: { texto, ms } }
// Uso: node 08-paddle.mjs fotos|movil [--modelo tiny|small|medium|latin] [--conf 0.3] [--estrategia per-box] [--motor canvas-native] [--espacios]
// Después: node 03-buscar.mjs b movil paddle-<modelo>
import { existsSync } from "node:fs";
import sharp from "sharp";
import { PaddleOcrService, V5_LATIN_MOBILE_MODEL, V6_MEDIUM_MODEL, V6_SMALL_MODEL, V6_TINY_MODEL } from "ppu-paddle-ocr";
import { limpiarTextoOcr } from "../../src/lib/identificar/etiqueta.ts";
import { escribirJson, leerJson, ruta } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const variante = args.find((a) => a === "fotos" || a === "movil") ?? "movil";
const MODELO = opt("--modelo", "tiny");
const CONF = opt("--conf", null); // umbral de confianza (por defecto 0.5)
const ESTRATEGIA = opt("--estrategia", null); // per-line (por defecto) | per-box | cross-line
// En el navegador (ppu-paddle-ocr/web) el motor es siempre canvas-native.
const MOTOR = opt("--motor", null); // opencv (por defecto en Node) | canvas-native
// Recupera espacios entre palabras que el modelo se come («GRANRESERVA»).
const ESPACIOS = args.includes("--espacios");
const modelos = { tiny: V6_TINY_MODEL, small: V6_SMALL_MODEL, medium: V6_MEDIUM_MODEL, latin: V5_LATIN_MOBILE_MODEL };
if (!modelos[MODELO]) throw new Error(`modelo desconocido: ${MODELO}`);

const extra = `${CONF ? `-c${CONF}` : ""}${ESTRATEGIA ? `-${ESTRATEGIA}` : ""}${MOTOR ? `-${MOTOR}` : ""}${ESPACIOS ? "-espacios" : ""}`;
const salida = `ocr-${variante}-paddle-${MODELO}${extra}.json`;
const muestra = await leerJson("muestra.json");
const hechos = existsSync(ruta(salida)) ? await leerJson(salida) : {};

const ocr = new PaddleOcrService({
  model: modelos[MODELO],
  ...(MOTOR ? { processing: { engine: MOTOR } } : {}),
  recognition: { ...(CONF ? { minimumConfidence: Number(CONF) } : {}), ...(ESTRATEGIA ? { strategy: ESTRATEGIA } : {}), ...(ESPACIOS ? { spaceRecovery: true } : {}) },
});
await ocr.initialize();

let n = 0;
for (const f of muestra.filter((x) => !hechos[x.imagen_id])) {
  const t0 = performance.now();
  const buf = await sharp(ruta(variante, `${f.imagen_id}.jpg`))
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  let texto = "";
  try {
    texto = limpiarTextoOcr((await ocr.recognize(ab)).text ?? "");
  } catch (e) {
    console.error(f.imagen_id, e.message);
  }
  hechos[f.imagen_id] = { texto, ms: Math.round(performance.now() - t0) };
  if (++n % 20 === 0) {
    process.stdout.write(`\r${MODELO} ${variante}: ${n}`);
    await escribirJson(salida, hechos);
  }
}
await escribirJson(salida, hechos);
await ocr.destroy();
const ms = muestra.map((f) => hechos[f.imagen_id].ms).sort((a, b) => a - b);
const vacios = muestra.filter((f) => !hechos[f.imagen_id].texto).length;
console.log(`\npaddle-${MODELO}${extra} ${variante}: ${muestra.length} fotos · sin texto ${vacios} · mediana ${ms[ms.length >> 1]} ms, p90 ${ms[Math.floor(ms.length * 0.9)]} ms`);
