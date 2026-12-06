// Techo de la vía C: «lo que diría un lector perfecto» sacado del catálogo
// (bodega, nombre, tipo y D.O. del vino correcto) → llm-oraculo.json.
// Mide la búsqueda estructurada sola: node 03-buscar.mjs c oraculo
import { escribirJson, leerJson } from "./lib.mjs";

const cat = new Map((await leerJson("catalogo.json")).map((v) => [v.id, v]));
const out = {};
for (const f of await leerJson("muestra.json")) {
  const v = cat.get(f.vino_id);
  out[f.imagen_id] = { json: { bodega: v.bodega, nombre: v.nombre, variedades: [], denominacion: v.denominacion, tipo: v.tipo, anada: null } };
}
await escribirJson("llm-oraculo.json", out);
