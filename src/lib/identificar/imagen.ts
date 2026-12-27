// Segunda vía del escáner: parecido de imagen. El navegador calcula el
// embedding de la foto con SigLIP base (versión q4, 63 MB) y el servidor
// busca las fotos de botella del catálogo más parecidas
// (identificar_por_imagenes). Las del catálogo se calculan con el mismo modelo
// en fp32 (scripts/embeddings-imagenes). En el banco de pruebas, q4 frente a
// fp32 pierde unos 3 puntos (ver docs/research/escaner-algoritmos.md).
//
// El modelo se descarga de Hugging Face (revisión fija) y se guarda en Cache
// Storage: solo la primera vez. La foto no sale del móvil; solo las huellas.
//
// Solo para el cliente.

import { contexto, crearLienzo } from "./lienzo";
import { descargar, prepararOrt } from "./modelos";

// Misma revisión que scripts/embeddings-imagenes/index.mjs.
const MODELO = "Xenova/siglip-base-patch16-224";
const REVISION = "4649052661e53c7000355844105f8a1792088239";
const URL_MODELO = `https://huggingface.co/${MODELO}/resolve/${REVISION}/onnx/vision_model_q4.onnx`;
const LADO = 224;

// Tres encuadres de la foto: entera, el centro (sin fondo) y la franja
// vertical donde cae la botella. Comparar los tres acierta bastante más que
// solo la foto entera.
const ENCUADRES = [
  { x: 0, y: 0, w: 1, h: 1 },
  { x: 0.12, y: 0.12, w: 0.76, h: 0.76 },
  { x: 0.2, y: 0, w: 0.6, h: 1 },
];

export type BuscadorImagen = {
  huellas(fotos: ImageBitmap[]): Promise<number[][]>;
  cerrar(): Promise<void>;
};

// Lo mismo que SiglipImageProcessor: 224×224 sin recortar (bicúbico; aquí el
// suavizado «high» del canvas), escala a [0, 1] y normaliza con media y
// desviación 0,5 → [-1, 1]. Formato NCHW.
function pixeles(foto: ImageBitmap, zona: (typeof ENCUADRES)[number]): Float32Array {
  const c = crearLienzo(LADO, LADO);
  const ctx = contexto(c);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    foto,
    foto.width * zona.x,
    foto.height * zona.y,
    foto.width * zona.w,
    foto.height * zona.h,
    0,
    0,
    LADO,
    LADO,
  );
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

  async function huella(foto: ImageBitmap, zona: (typeof ENCUADRES)[number]): Promise<number[]> {
    const entrada = new ort.Tensor("float32", pixeles(foto, zona), [1, 3, LADO, LADO]);
    const salida = await sesion.run({ [sesion.inputNames[0]]: entrada });
    const v = (salida.pooler_output ?? salida[sesion.outputNames[sesion.outputNames.length - 1]]).data as Float32Array;
    let norma = 0;
    for (const x of v) norma += x * x;
    norma = Math.sqrt(norma) || 1;
    // Redondeado: viaja al servidor como JSON (768 números).
    return Array.from(v, (x) => Math.round((x / norma) * 1e5) / 1e5);
  }

  return {
    async huellas(fotos) {
      const out: number[][] = [];
      if (fotos[0]) for (const zona of ENCUADRES) out.push(await huella(fotos[0], zona));
      return out;
    },
    async cerrar() {
      await sesion.release();
    },
  };
}
