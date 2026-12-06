// 2. OCR como en la app (vía A): tesseract.js 7, modelo «spa» best_int, LSTM,
// PSM SPARSE_TEXT, foto reducida a ≤1600 px, en grises y contraste ×1.25 (lo
// mismo que prepararImagen() de bottle-scanner.tsx), y limpiarTextoOcr().
// Salida: ocr-<variante>.json { imagen_id: { texto, ms } }.
// Uso: node 02-ocr.mjs [fotos|movil] [--workers 4]
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createWorker, OEM, PSM } from "tesseract.js";
import { limpiarTextoOcr } from "../../src/lib/identificar/etiqueta.ts";
import { AQUI, DATOS, enParalelo, escribirJson, leerJson, ruta } from "./lib.mjs";

const args = process.argv.slice(2);
const variante = args.find((a) => a === "fotos" || a === "movil") ?? "fotos";
const NW = Number(args[args.indexOf("--workers") + 1]) || 4;
const salida = `ocr-${variante}.json`;

const muestra = await leerJson("muestra.json");
const hechos = existsSync(ruta(salida)) ? await leerJson(salida) : {};

// CSS contrast(c): (x - 0.5)·c + 0.5 sobre [0,1].
async function preparar(file) {
  return sharp(file)
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .grayscale()
    .linear(1.25, -0.125 * 255)
    .png()
    .toBuffer();
}

const langPath = path.join(AQUI, "node_modules/@tesseract.js-data/spa/4.0.0_best_int");
const workers = await Promise.all(
  Array.from({ length: NW }, async () => {
    const w = await createWorker("spa", OEM.LSTM_ONLY, { langPath, cachePath: path.join(DATOS, ".tesseract"), gzip: true });
    await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    return w;
  }),
);

const pendientes = muestra.filter((f) => !hechos[f.imagen_id]);
let n = 0;
await enParalelo(
  pendientes.map((f, i) => ({ f, w: workers[i % NW] })),
  NW,
  async ({ f }, k) => {
    const w = workers[k % NW];
    const t0 = performance.now();
    const img = await preparar(ruta(variante, `${f.imagen_id}.jpg`));
    const { data } = await w.recognize(img);
    hechos[f.imagen_id] = { texto: limpiarTextoOcr(data.text), ms: Math.round(performance.now() - t0) };
    if (++n % 20 === 0) {
      process.stdout.write(`\r${variante}: ${n}/${pendientes.length}`);
      await escribirJson(salida, hechos);
    }
  },
);
await escribirJson(salida, hechos);
await Promise.all(workers.map((w) => w.terminate()));
console.log(`\n${variante}: ${Object.keys(hechos).length} textos → ${salida}`);
