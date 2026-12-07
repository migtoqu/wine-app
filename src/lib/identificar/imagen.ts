// Segunda vía del escáner: parecido de imagen. El navegador calcula el
// embedding de la foto con SigLIP base (versión q4, 63 MB) y el servidor
// busca las fotos de botella del catálogo más parecidas
// (identificar_por_imagen). Las del catálogo se calculan con el mismo modelo
// en fp32 (scripts/embeddings-imagenes). En el banco de pruebas, q4 frente a
// fp32 pierde unos 3 puntos (ver docs/research/escaner-algoritmos.md).
//
// El modelo se descarga de Hugging Face (revisión fija) y se guarda en Cache
// Storage: solo la primera vez. La foto no sale del móvil; solo el embedding.
//
// Solo para el cliente.

import { descargar, prepararOrt } from "./modelos";

// Misma revisión que scripts/embeddings-imagenes/index.mjs.
const MODELO = "Xenova/siglip-base-patch16-224";
const REVISION = "4649052661e53c7000355844105f8a1792088239";
const URL_MODELO = `https://huggingface.co/${MODELO}/resolve/${REVISION}/onnx/vision_model_q4.onnx`;
const LADO = 224;

export type BuscadorImagen = {
  embedding(imagen: HTMLCanvasElement): Promise<number[]>;
  cerrar(): Promise<void>;
};

// Lo mismo que SiglipImageProcessor: 224×224 sin recortar (bicúbico; aquí el
// suavizado «high» del canvas), escala a [0, 1] y normaliza con media y
// desviación 0,5 → [-1, 1]. Formato NCHW.
function pixeles(imagen: HTMLCanvasElement): Float32Array {
  const c = document.createElement("canvas");
  c.width = c.height = LADO;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(imagen, 0, 0, LADO, LADO);
  const { data } = ctx.getImageData(0, 0, LADO, LADO);
  const n = LADO * LADO;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    out[i] = data[i * 4] / 127.5 - 1;
    out[n + i] = data[i * 4 + 1] / 127.5 - 1;
    out[2 * n + i] = data[i * 4 + 2] / 127.5 - 1;
  }
  return out;
}

export async function crearBuscadorImagen(onProgreso: (p: number) => void): Promise<BuscadorImagen> {
  const ort = await prepararOrt();
  const [modelo] = await descargar([URL_MODELO], (p) => onProgreso(p * 0.95), { cachear: true });
  const sesion = await ort.InferenceSession.create(new Uint8Array(modelo), {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
  onProgreso(1);

  return {
    async embedding(imagen) {
      const entrada = new ort.Tensor("float32", pixeles(imagen), [1, 3, LADO, LADO]);
      const salida = await sesion.run({ [sesion.inputNames[0]]: entrada });
      const v = (salida.pooler_output ?? salida[sesion.outputNames[sesion.outputNames.length - 1]]).data as Float32Array;
      let norma = 0;
      for (const x of v) norma += x * x;
      norma = Math.sqrt(norma) || 1;
      // Redondeado: viaja al servidor como JSON (768 números).
      return Array.from(v, (x) => Math.round((x / norma) * 1e6) / 1e6);
    },
    async cerrar() {
      await sesion.release();
    },
  };
}
