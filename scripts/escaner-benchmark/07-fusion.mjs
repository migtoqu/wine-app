// 7. Híbrido D + texto: fusión por rango recíproco (RRF) de la lista de
// imagen (D) y la de texto (B con OCR, o C con el modelo de visión). El texto
// pesa más: suele acertar cuando lee algo, y la imagen cubre cuando no.
// Modo «reordenar» (peso = 0): manda el orden de la imagen y el texto solo
// sube al primer puesto un candidato que la imagen ya tenía en su top-5.
// Uso: node 07-fusion.mjs <busqueda-texto> <busqueda-imagen> [peso-texto|0]
//   p. ej.: node 07-fusion.mjs b-movil d-siglip-movil 0
import { bodegas, escribirJson, leerJson, pct, puntuar } from "./lib.mjs";

const [texto, imagen, pesoStr] = process.argv.slice(2);
const peso = pesoStr === undefined ? 2 : Number(pesoStr);
const muestra = await leerJson("muestra.json");
const T = await leerJson(`busqueda-${texto}.json`);
const I = await leerJson(`busqueda-${imagen}.json`);
const res = {};
for (const f of muestra) {
  if (peso === 0) {
    const img = I[f.imagen_id]?.res ?? [];
    const txt = (T[f.imagen_id]?.res ?? []).map((r) => r.vino_id);
    const sube = txt.find((v) => img.some((r) => r.vino_id === v));
    res[f.imagen_id] = { res: sube ? [img.find((r) => r.vino_id === sube), ...img.filter((r) => r.vino_id !== sube)] : img };
    continue;
  }
  const s = new Map();
  (T[f.imagen_id]?.res ?? []).forEach((r, k) => s.set(r.vino_id, (s.get(r.vino_id) ?? 0) + peso / (1 + k)));
  (I[f.imagen_id]?.res ?? []).forEach((r, k) => s.set(r.vino_id, (s.get(r.vino_id) ?? 0) + 1 / (1 + k)));
  res[f.imagen_id] = { res: [...s.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([vino_id, p]) => ({ vino_id, p })) };
}
await escribirJson(`busqueda-fusion-${texto}+${imagen}.json`, res);
const p = puntuar(muestra, Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.res])), await bodegas());
console.log(`${texto} + ${imagen} (${peso === 0 ? "reordenar" : `peso texto ${peso}`}): top-1 ${pct(p.top1)} · top-3 ${pct(p.top3)} · bodega ${pct(p.bodega1)}`);
