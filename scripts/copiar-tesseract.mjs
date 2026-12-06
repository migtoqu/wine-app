// Copia a public/vendor/ lo que necesita el OCR del reconocimiento de botellas
// (tesseract.js): el worker, el núcleo WebAssembly (solo las variantes LSTM, que
// son las que se usan) y el modelo de español. Así todo se sirve desde la propia
// app, sin CDN externos. Se ejecuta en predev y prebuild; public/vendor/ no se versiona.
import { copyFile, mkdir, readFile } from "node:fs/promises";

const raiz = new URL("../node_modules/", import.meta.url);
const { version } = JSON.parse(await readFile(new URL("tesseract.js/package.json", raiz), "utf8"));
const destino = new URL(`../public/vendor/tesseract-${version}/`, import.meta.url);
await mkdir(new URL("core/", destino), { recursive: true });
await mkdir(new URL("lang/", destino), { recursive: true });

await copyFile(new URL("tesseract.js/dist/worker.min.js", raiz), new URL("worker.min.js", destino));
for (const variante of ["lstm", "simd-lstm", "relaxedsimd-lstm"]) {
  const f = `tesseract-core-${variante}.wasm.js`;
  await copyFile(new URL(`tesseract.js-core/${f}`, raiz), new URL(`core/${f}`, destino));
}
await copyFile(
  new URL("@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz", raiz),
  new URL("lang/spa.traineddata.gz", destino),
);
console.log(`tesseract-${version} → public/vendor/`);
