// Deja en public/vendor/ lo que necesita el OCR del escáner de botellas
// (PaddleOCR con ppu-paddle-ocr/web): el núcleo WebAssembly de onnxruntime-web
// (solo la variante WASM, sin WebGPU) y los modelos PP-OCRv5 (detector y
// reconocedor latino, con su diccionario). Así todo se sirve desde la propia
// app, sin CDN externos. Los modelos no vienen en npm: se descargan una vez,
// se comprueba su SHA-256 y se guardan en node_modules/.cache/paddleocr.
// Se ejecuta en predev y prebuild; public/vendor/ no se versiona.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const raiz = new URL("../node_modules/", import.meta.url);
const { version } = JSON.parse(await readFile(new URL("onnxruntime-web/package.json", raiz), "utf8"));

const ort = new URL(`../public/vendor/onnxruntime-web-${version}/`, import.meta.url);
await mkdir(ort, { recursive: true });
for (const f of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  await copyFile(new URL(`onnxruntime-web/dist/${f}`, raiz), new URL(f, ort));
}

const BASE = "https://huggingface.co/snowfluke/ppu-paddle-ocr-models/resolve/main";
const MODELOS = [
  {
    nombre: "det.onnx",
    url: `${BASE}/detection/PP-OCRv5_mobile_det_infer.onnx`,
    sha256: "d7fe3ea74652890722c0f4d02458b7261d9f5ae6c92904d05707c9eb155c7924",
  },
  {
    nombre: "rec-latin.onnx",
    url: `${BASE}/recognition/multi/latin/v5/latin_PP-OCRv5_mobile_rec_infer.onnx`,
    sha256: "497dbed20b7fd86334c9deb5082c2958982a316bb16e3589ebc6502cd85cae79",
  },
  {
    nombre: "dict-latin.txt",
    url: `${BASE}/recognition/multi/latin/v5/ppocrv5_latin_dict.txt`,
    sha256: "7274e68c7675355e45dd75c360c83faa0d0624de33a704c799a7da8897662201",
  },
];
const cache = new URL(".cache/paddleocr/", raiz);
const destino = new URL("../public/vendor/paddleocr-v5-latin/", import.meta.url);
await mkdir(cache, { recursive: true });
await mkdir(destino, { recursive: true });

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
for (const m of MODELOS) {
  const enCache = new URL(m.nombre, cache);
  let buf = await readFile(enCache).catch(() => null);
  if (!buf || sha(buf) !== m.sha256) {
    const r = await fetch(m.url);
    if (!r.ok) throw new Error(`No se pudo descargar ${m.url}: ${r.status}`);
    buf = Buffer.from(await r.arrayBuffer());
    if (sha(buf) !== m.sha256) throw new Error(`SHA-256 distinto en ${m.nombre}: el modelo publicado ha cambiado`);
    await writeFile(enCache, buf);
  }
  await copyFile(enCache, new URL(m.nombre, destino));
}
console.log(`onnxruntime-web-${version} y paddleocr-v5-latin → public/vendor/`);
