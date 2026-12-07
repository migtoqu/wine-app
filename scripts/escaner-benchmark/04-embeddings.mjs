// 4. Vía D: parecido de imagen. Embedding de cada foto del catálogo (índice)
// y de cada foto de prueba «de móvil», vecino más cercano por coseno, un
// resultado por vino. (Con la foto limpia no se mide: es la misma imagen que
// está en el índice.) Todo en local con transformers.js.
// Salida: emb-<modelo>-indice.bin/.json y busqueda-d-<modelo>-movil.json
// Uso: node 04-embeddings.mjs clip|siglip|dinov2 [--dtype q8|q4|fp16|...]
//   --dtype: precisión del modelo para las fotos de consulta (la del móvil);
//   el índice se calcula siempre en fp32, como haría el servidor.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import {
  AutoModel, AutoProcessor, CLIPVisionModelWithProjection, RawImage, SiglipVisionModel,
} from "@huggingface/transformers";
import { escribirJson, leerJson, pct, puntuar, ruta } from "./lib.mjs";

const MODELOS = {
  clip: { id: "Xenova/clip-vit-base-patch32", clase: CLIPVisionModelWithProjection, salida: (o) => o.image_embeds },
  siglip: { id: "Xenova/siglip-base-patch16-224", clase: SiglipVisionModel, salida: (o) => o.pooler_output },
  // DINOv2: token [CLS] de la última capa.
  dinov2: { id: "Xenova/dinov2-small", clase: AutoModel, salida: (o) => o.last_hidden_state.slice(null, 0, null) },
};

const nombre = process.argv[2] ?? "clip";
const argv = process.argv.slice(2);
const DTYPE = argv.includes("--dtype") ? argv[argv.indexOf("--dtype") + 1] : "fp32";
const sufijo = DTYPE === "fp32" ? "" : `-${DTYPE}`;
const cfg = MODELOS[nombre];
const processor = await AutoProcessor.from_pretrained(cfg.id);
const modelIndice = await cfg.clase.from_pretrained(cfg.id, { dtype: "fp32" });
const modelConsulta = DTYPE === "fp32" ? modelIndice : await cfg.clase.from_pretrained(cfg.id, { dtype: DTYPE });

async function embed(file, model = modelIndice) {
  const img = await RawImage.read(file);
  const out = cfg.salida(await model(await processor(img)));
  const v = Float32Array.from(out.data);
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

// Índice (se guarda para no recalcular).
const indice = await leerJson("indice.json");
const binF = ruta(`emb-${nombre}-indice.bin`);
let dim;
let matriz;
if (existsSync(binF)) {
  const buf = await readFile(binF);
  matriz = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  dim = matriz.length / indice.length;
} else {
  const t0 = performance.now();
  const vs = [];
  for (const [k, f] of indice.entries()) {
    vs.push(await embed(ruta("fotos", `${f.imagen_id}.jpg`)));
    if (k % 100 === 0) process.stdout.write(`\r${nombre} índice ${k}/${indice.length}`);
  }
  dim = vs[0].length;
  matriz = new Float32Array(vs.length * dim);
  vs.forEach((v, k) => matriz.set(v, k * dim));
  await writeFile(binF, Buffer.from(matriz.buffer));
  console.log(`\n${nombre}: índice en ${((performance.now() - t0) / 1000).toFixed(0)} s (dim ${dim})`);
}

const muestra = await leerJson("muestra.json");
const resultados = {};
const tiempos = [];
for (const f of muestra) {
  const t0 = performance.now();
  const q = await embed(ruta("movil", `${f.imagen_id}.jpg`), modelConsulta);
  const tEmb = performance.now() - t0;
  // Mejor parecido por vino.
  const porVino = new Map();
  for (let k = 0; k < indice.length; k++) {
    let s = 0;
    const o = k * dim;
    for (let i = 0; i < dim; i++) s += q[i] * matriz[o + i];
    const vino = indice[k].vino_id;
    if (!porVino.has(vino) || porVino.get(vino) < s) porVino.set(vino, s);
  }
  const res = [...porVino.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([vino_id, p]) => ({ vino_id, p }));
  tiempos.push({ emb: tEmb, total: performance.now() - t0 });
  resultados[f.imagen_id] = { ms: Math.round(performance.now() - t0), msEmbedding: Math.round(tEmb), res };
}
await escribirJson(`busqueda-d-${nombre}${sufijo}-movil.json`, resultados);
const p = puntuar(muestra, Object.fromEntries(Object.entries(resultados).map(([k, v]) => [k, v.res])));
const ms = tiempos.map((t) => t.emb).sort((a, b) => a - b);
console.log(`d-${nombre}${sufijo}/movil: top-1 ${pct(p.top1)} · top-3 ${pct(p.top3)} · embedding mediana ${Math.round(ms[ms.length >> 1])} ms`);
