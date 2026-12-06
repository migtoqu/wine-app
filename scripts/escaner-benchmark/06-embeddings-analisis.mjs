// 6. Vía D a fondo, con los embeddings ya calculados (04-embeddings.mjs):
//  a) «Móvil simulado»: de los fallos, cuántos se van a otro vino de la MISMA
//     bodega (etiquetas casi iguales: crianza/reserva, añadas…).
//  b) Prueba cruzada, más realista: vinos con 2+ fotos en el índice (de tiendas
//     distintas). Se consulta con una y se quita del índice: ¿sale el vino por
//     su otra foto? Se separan las «casi idénticas» (coseno ≥ 0,97: la misma
//     foto del fabricante en dos tiendas).
// Uso: node 06-embeddings-analisis.mjs clip|siglip|dinov2
import { readFile } from "node:fs/promises";
import { bodegas, leerJson, pct, ruta } from "./lib.mjs";

const nombre = process.argv[2] ?? "siglip";
const indice = await leerJson("indice.json");
const buf = await readFile(ruta(`emb-${nombre}-indice.bin`));
const M = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
const dim = M.length / indice.length;
const bod = await bodegas();
const muestra = await leerJson("muestra.json");

// a)
const res = await leerJson(`busqueda-d-${nombre}-movil.json`);
let fallos = 0;
let mismaBodega = 0;
for (const f of muestra) {
  const top = res[f.imagen_id].res[0]?.vino_id;
  if (top === f.vino_id) continue;
  fallos++;
  if (bod.get(top) === bod.get(f.vino_id)) mismaBodega++;
}
console.log(`${nombre} · móvil simulado: ${fallos} fallos, ${mismaBodega} (${pct(mismaBodega / fallos)}) con otro vino de la misma bodega`);

// b)
const porVino = new Map();
indice.forEach((f, k) => porVino.set(f.vino_id, [...(porVino.get(f.vino_id) ?? []), k]));
const casos = [...porVino.entries()].filter(([, ks]) => ks.length >= 2);
const cos = (a, b) => {
  let s = 0;
  for (let i = 0; i < dim; i++) s += M[a * dim + i] * M[b * dim + i];
  return s;
};
const stats = { todos: [0, 0, 0, 0, 0], distintas: [0, 0, 0, 0, 0] }; // n, top1, top3, bodega1, mismaBodegaEnFallo
for (const [vino, ks] of casos) {
  const q = ks[0];
  const mejorPropia = Math.max(...ks.slice(1).map((k) => cos(q, k)));
  const mejor = new Map();
  for (let k = 0; k < indice.length; k++) {
    if (k === q) continue;
    const s = cos(q, k);
    const v = indice[k].vino_id;
    if (!mejor.has(v) || mejor.get(v) < s) mejor.set(v, s);
  }
  const top = [...mejor.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([v]) => v);
  for (const g of mejorPropia >= 0.97 ? ["todos"] : ["todos", "distintas"]) {
    const s = stats[g];
    s[0]++;
    if (top[0] === vino) s[1]++;
    if (top.includes(vino)) s[2]++;
    if (bod.get(top[0]) === bod.get(vino)) s[3]++;
    if (top[0] !== vino && bod.get(top[0]) === bod.get(vino)) s[4]++;
  }
}
for (const [g, [n, t1, t3, b1, mb]] of Object.entries(stats)) {
  console.log(`${nombre} · cruzada (${g === "todos" ? "todas" : "sin casi idénticas"}): n=${n} · top-1 ${pct(t1 / n)} · top-3 ${pct(t3 / n)} · bodega ${pct(b1 / n)} · fallos con misma bodega ${mb}/${n - t1}`);
}
