// 5. Vía C: un modelo con visión (Claude Haiku 5.5, el más barato con visión)
// lee la foto y devuelve JSON {bodega, nombre, variedades, denominacion, tipo,
// anada}; luego 03-buscar.mjs c lo cruza con el catálogo (identificar_etiqueta_v3
// con pistas). Aquí la foto SÍ sale del dispositivo (va a la API de Anthropic).
// Necesita ANTHROPIC_API_KEY (entorno o .env.local en la raíz del repo).
// Salida: llm-<variante>.json { imagen_id: { json, ms, entrada, salida, usd } }
// Uso: node 05-llm.mjs fotos|movil [--n 300] [--modelo claude-haiku-5-5]
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import sharp from "sharp";
import { z } from "zod";
import { enParalelo, escribirJson, leerJson, RAIZ, ruta } from "./lib.mjs";

const args = process.argv.slice(2);
const variante = args.find((a) => a === "fotos" || a === "movil") ?? "movil";
const N = Number(args[args.indexOf("--n") + 1]) || 300;
const MODELO = args.includes("--modelo") ? args[args.indexOf("--modelo") + 1] : "claude-haiku-5-5";
// $/millón de tokens (precios de lista, prompts < 100K).
const PRECIO = { "claude-haiku-5-5": [0.1, 0.5], "claude-sonnet-5-5": [2, 10], "claude-opus-5-5": [4, 20] }[MODELO];

for (const f of [path.join(RAIZ, ".env.local"), path.resolve(RAIZ, "../../../.env.local")]) {
  if (process.env.ANTHROPIC_API_KEY || !existsSync(f)) continue;
  const m = (await readFile(f, "utf8")).match(/^ANTHROPIC_API_KEY=(.+)$/m);
  if (m) process.env.ANTHROPIC_API_KEY = m[1].trim().replace(/^["']|["']$/g, "");
}

const Etiqueta = z.object({
  bodega: z.string().nullable().describe("Bodega o productor tal como aparece en la etiqueta"),
  nombre: z.string().nullable().describe("Nombre del vino (marca y línea), sin la bodega si va aparte"),
  variedades: z.array(z.string()).describe("Variedades de uva que se leen en la etiqueta"),
  denominacion: z.string().nullable().describe("Denominación de origen o indicación geográfica"),
  tipo: z.enum(["tinto", "blanco", "rosado", "espumoso", "generoso", "dulce", "naranja"]).nullable(),
  anada: z.number().int().nullable().describe("Año de cosecha si aparece"),
});

const SISTEMA = `Lees etiquetas de botellas de vino (sobre todo españolas) para buscarlas en un catálogo.
Devuelve solo lo que se lee en la foto o se deduce con seguridad de ella (el tipo por el color del vino
o de la etiqueta si no lo pone). Copia los nombres como aparecen, sin traducir ni completar de memoria.
Si algo no se ve, null (o lista vacía).`;

const client = new Anthropic();
const muestra = (await leerJson("muestra.json")).slice(0, N);
const salida = `llm-${variante}.json`;
const hechos = existsSync(ruta(salida)) ? await leerJson(salida) : {};

// Como haría la app: foto reducida a 1280 px de lado mayor (≈ 1.200 tokens de imagen como mucho).
async function imagen(file) {
  return (await sharp(file).resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()).toString("base64");
}

let n = 0;
await enParalelo(muestra.filter((f) => !hechos[f.imagen_id]), 4, async (f) => {
  const data = await imagen(ruta(variante, `${f.imagen_id}.jpg`));
  const t0 = performance.now();
  try {
    const r = await client.messages.parse({
      model: MODELO,
      max_tokens: 2000,
      system: SISTEMA,
      output_config: { effort: "low", format: zodOutputFormat(Etiqueta) },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data } },
          { type: "text", text: "Extrae los datos de esta etiqueta." },
        ],
      }],
    });
    const u = r.usage;
    const entrada = u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    hechos[f.imagen_id] = {
      json: r.stop_reason === "refusal" ? null : r.parsed_output,
      stop: r.stop_reason,
      ms: Math.round(performance.now() - t0),
      entrada,
      salida: u.output_tokens,
      usd: (entrada * PRECIO[0] + u.output_tokens * PRECIO[1]) / 1e6,
    };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw e;
    hechos[f.imagen_id] = { json: null, error: e.message, ms: Math.round(performance.now() - t0) };
  }
  if (++n % 20 === 0) {
    process.stdout.write(`\r${variante}: ${n}`);
    await escribirJson(salida, hechos);
  }
});
await escribirJson(salida, hechos);
const xs = Object.values(hechos).filter((x) => x.usd !== undefined);
const ms = xs.map((x) => x.ms).sort((a, b) => a - b);
const usd = xs.reduce((s, x) => s + x.usd, 0) / xs.length;
console.log(`\n${MODELO} ${variante}: ${xs.length} fotos · ${(usd * 1000).toFixed(3)} $/1000 fotos · latencia mediana ${ms[ms.length >> 1]} ms, p90 ${ms[Math.floor(ms.length * 0.9)]} ms`);
