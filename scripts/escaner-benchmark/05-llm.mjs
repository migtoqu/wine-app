// 5. Vía C: un modelo de visión gratuito que corre en local (Ollama) lee la
// foto y devuelve JSON {bodega, nombre, variedades, denominacion, tipo, anada};
// luego 03-buscar.mjs c lo cruza con el catálogo (identificar_etiqueta_v3 con
// pistas). Sin API de pago: coste 0 y la foto no sale del ordenador/servidor.
// Requiere `ollama serve` y el modelo descargado (`ollama pull <modelo>`).
// Salida: llm-<variante>[-<etiqueta>].json { imagen_id: { json, ms, crudo? } }
// Uso: node 05-llm.mjs fotos|movil [--n 300] [--modelo gemma4:e2b-it-qat] [--etiqueta gemma]
import { existsSync } from "node:fs";
import sharp from "sharp";
import { escribirJson, leerJson, ruta } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const variante = args.find((a) => a === "fotos" || a === "movil") ?? "movil";
const N = Number(opt("--n", 300));
const MODELO = opt("--modelo", "gemma4:e2b-it-qat");
const etiqueta = opt("--etiqueta", null);
const OLLAMA = process.env.OLLAMA_HOST ?? "http://localhost:11434";

const TIPOS = ["tinto", "blanco", "rosado", "espumoso", "generoso", "dulce", "naranja"];
const ESQUEMA = {
  type: "object",
  properties: {
    bodega: { type: "string" },
    nombre: { type: "string" },
    variedades: { type: "array", items: { type: "string" } },
    denominacion: { type: "string" },
    tipo: { type: "string", enum: [...TIPOS, "desconocido"] },
    anada: { type: "integer" },
  },
  required: ["bodega", "nombre", "variedades", "denominacion", "tipo", "anada"],
};

const PROMPT = `Lee la etiqueta de esta botella de vino (sobre todo españoles) para buscarla en un catálogo.
Responde SOLO con un objeto JSON con estas claves:
- "bodega": bodega o productor tal como aparece ("" si no se ve)
- "nombre": nombre del vino (marca y línea), sin la bodega si va aparte ("" si no se ve)
- "variedades": lista de variedades de uva que se leen ([] si ninguna)
- "denominacion": denominación de origen o indicación geográfica ("" si no se ve)
- "tipo": uno de ${TIPOS.join(", ")} o "desconocido" (por el color del vino o la etiqueta)
- "anada": año de cosecha como número (0 si no aparece)
Copia los textos como aparecen, sin traducir ni completar de memoria.`;

// Gemma (llama.cpp) acepta un esquema en `format`; los modelos que Ollama
// sirve con MLX (qwen3.5) devuelven 501 con `format`, así que a esos se les
// pide el JSON solo en el prompt y se extrae del texto.
const conFormato = !/qwen/i.test(MODELO);

function limpiar(j) {
  if (!j || typeof j !== "object") return null;
  const s = (x) => (typeof x === "string" && x.trim() && !/^(null|none|n\/a|desconocid[oa]|-)$/i.test(x.trim()) ? x.trim() : null);
  const tipo = s(j.tipo)?.toLowerCase();
  const anada = Number(j.anada);
  return {
    bodega: s(j.bodega),
    nombre: s(j.nombre),
    variedades: Array.isArray(j.variedades) ? j.variedades.map(s).filter(Boolean) : [],
    denominacion: s(j.denominacion),
    tipo: TIPOS.includes(tipo) ? tipo : null,
    anada: anada >= 1900 && anada <= 2030 ? anada : null,
  };
}

function extraerJson(texto) {
  const m = texto.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

// Como haría la app: foto reducida (896 px de lado mayor: la resolución nativa
// del codificador de visión de Gemma; más no mejora y tarda más).
async function imagen(file) {
  return (await sharp(file).resize({ width: 896, height: 896, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()).toString("base64");
}

const muestra = (await leerJson("muestra.json")).slice(0, N);
const salida = `llm-${variante}${etiqueta ? `-${etiqueta}` : ""}.json`;
const hechos = existsSync(ruta(salida)) ? await leerJson(salida) : {};

let n = 0;
// De una en una: con 8 GB de RAM el modelo no admite peticiones en paralelo.
for (const f of muestra.filter((x) => !hechos[x.imagen_id])) {
  const t0 = performance.now();
  try {
    const r = await fetch(`${OLLAMA}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODELO,
        stream: false,
        think: false,
        keep_alive: "30m",
        ...(conFormato ? { format: ESQUEMA } : {}),
        options: { temperature: 0, num_predict: 400 },
        messages: [{ role: "user", content: PROMPT, images: [await imagen(ruta(variante, `${f.imagen_id}.jpg`))] }],
      }),
    });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    const { message } = await r.json();
    const json = limpiar(extraerJson(message.content));
    hechos[f.imagen_id] = { json, ms: Math.round(performance.now() - t0), ...(json ? {} : { crudo: message.content.slice(0, 500) }) };
  } catch (e) {
    hechos[f.imagen_id] = { json: null, error: e.message, ms: Math.round(performance.now() - t0) };
  }
  if (++n % 10 === 0) {
    process.stdout.write(`\r${MODELO} ${variante}: ${n}`);
    await escribirJson(salida, hechos);
  }
}
await escribirJson(salida, hechos);
const xs = muestra.map((f) => hechos[f.imagen_id]).filter(Boolean);
const ms = xs.map((x) => x.ms).sort((a, b) => a - b);
console.log(`\n${MODELO} ${variante}: ${xs.length} fotos · sin JSON ${xs.filter((x) => !x.json).length} · latencia mediana ${ms[ms.length >> 1]} ms, p90 ${ms[Math.floor(ms.length * 0.9)]} ms · coste 0`);
