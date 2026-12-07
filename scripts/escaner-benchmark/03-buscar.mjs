// 3. Búsqueda en el catálogo (copia local en PGlite, ver db-local.mjs) y
// acierto top-1/top-3.
//   a: identificar_etiqueta(texto OCR)          — lo que usa la app hoy
//   b: identificar_etiqueta_v3(texto OCR)       — tres etapas (prototipo)
//   c: identificar_etiqueta_v3(texto, pistas)   — con lo que extrae el LLM (llm-<variante>.json)
// Salida: busqueda-<via>-<variante>.json { imagen_id: { ms, res: [{vino_id, p, etapa}] } }
// Uso: node 03-buscar.mjs a|b|c fotos|movil|oraculo [etiqueta]
//   c con etiqueta lee llm-<variante>-<etiqueta>.json y mide solo las fotos que tenga;
//   a y b con etiqueta leen ocr-<variante>-<etiqueta>.json (p. ej. paddle-tiny).
import { abrirDb } from "./db-local.mjs";
import { bodegas, escribirJson, leerJson, pct, puntuar } from "./lib.mjs";

const [via = "a", variante = "fotos", etiqueta] = process.argv.slice(2);
const sufijo = etiqueta ? `-${etiqueta}` : "";
let muestra = await leerJson("muestra.json");

let entradas;
// Con «oraculo» (o la vía c) el texto sale de llm-<variante>.json; a y b lo
// reciben como texto, sin pistas.
if (via === "c" || variante === "oraculo") {
  const llm = await leerJson(`llm-${variante}${sufijo}.json`);
  muestra = muestra.filter((f) => llm[f.imagen_id]);
  entradas = muestra.map((f) => {
    const j = llm[f.imagen_id]?.json ?? {};
    const texto = [j.bodega, j.nombre, ...(j.variedades ?? []), j.denominacion, j.tipo].filter(Boolean).join("\n");
    return { id: f.imagen_id, texto, pistas: JSON.stringify(j) };
  });
} else {
  const ocr = await leerJson(`ocr-${variante}${sufijo}.json`);
  entradas = muestra.map((f) => ({ id: f.imagen_id, texto: ocr[f.imagen_id]?.texto ?? "", pistas: null }));
}

const llamada = {
  a: "public.identificar_etiqueta($1, 5)",
  b: "public.identificar_etiqueta_v3($1, null, 5)",
  c: "public.identificar_etiqueta_v3($1, $2::jsonb, 5)",
}[via];

const db = await abrirDb();
const resultados = {};
for (const e of entradas) {
  const t0 = performance.now();
  const { rows } = await db.query(
    `select vino_id, puntuacion as p${via === "a" ? "" : ", etapa"} from ${llamada}`,
    via === "c" ? [e.texto, e.pistas] : [e.texto],
  );
  resultados[e.id] = { ms: Math.round(performance.now() - t0), res: rows };
  if (Object.keys(resultados).length % 25 === 0)
    process.stdout.write(`\r${via}/${variante}: ${Object.keys(resultados).length}/${entradas.length}`);
}
await escribirJson(`busqueda-${via}-${variante}${sufijo}.json`, resultados);
const p = puntuar(muestra, Object.fromEntries(Object.entries(resultados).map(([k, v]) => [k, v.res])), await bodegas());
const ms = Object.values(resultados).map((r) => r.ms).sort((x, y) => x - y);
console.log(`\n${via}/${variante}${sufijo} (n=${p.n}): top-1 ${pct(p.top1)} · top-3 ${pct(p.top3)} · bodega ${pct(p.bodega1)} · sin resultado ${pct(p.sinResultado)} · SQL (PGlite) mediana ${ms[ms.length >> 1]} ms`);
