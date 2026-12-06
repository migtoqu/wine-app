// Fallos de una vía: vino correcto, texto leído y lo que devolvió.
// Uso: node analizar.mjs <via> <variante> [n] [--todos]
import { leerJson } from "./lib.mjs";

const [via, variante, nStr] = process.argv.slice(2);
const muestra = await leerJson("muestra.json");
const cat = new Map((await leerJson("catalogo.json")).map((v) => [v.id, v]));
const bus = await leerJson(`busqueda-${via}-${variante}.json`);
const ocr = via === "c" ? await leerJson(`llm-${variante}.json`) : await leerJson(`ocr-${variante}.json`);
const nom = (id) => { const v = cat.get(id); return v ? `${v.nombre} · ${v.bodega}` : id; };
let k = 0;
for (const f of muestra) {
  const res = bus[f.imagen_id]?.res ?? [];
  if (!process.argv.includes("--todos") && res[0]?.vino_id === f.vino_id) continue;
  if (k++ >= (Number(nStr) || 20)) break;
  const t = via === "c" ? JSON.stringify(ocr[f.imagen_id]?.json) : (ocr[f.imagen_id]?.texto ?? "").replace(/\n/g, " | ").slice(0, 160);
  console.log(`✗ ${nom(f.vino_id)}\n   texto: ${t}\n   → ${res.slice(0, 3).map((r) => nom(r.vino_id) + (r.etapa ? ` [${r.etapa}]` : "")).join("  //  ") || "(nada)"}`);
}
