// Lector de etiquetas en el navegador: PaddleOCR (PP-OCRv5, detector +
// reconocedor latino) con onnxruntime-web en WebAssembly. Todo se sirve desde
// /vendor (scripts/copiar-paddleocr.mjs): ni la foto ni el modelo pasan por
// terceros. En el banco de pruebas acierta el doble que tesseract (ver
// docs/research/escaner-algoritmos.md, «B con PaddleOCR»).
//
// Solo para el cliente: se importa con import() desde el escáner.

import type { PaddleOcrService } from "ppu-paddle-ocr/web";
import { juntarLecturas, limpiarTextoOcr } from "./etiqueta";
import { type Lienzo, realzar, recortar } from "./lienzo";
import { descargar, prepararOrt } from "./modelos";

const MODELOS = "/vendor/paddleocr-v5-latin";

export type Lector = {
  leer(fotos: ImageBitmap[]): Promise<string>;
  cerrar(): Promise<void>;
};

const LADO = 1600;
const ENTERA = { x: 0, y: 0, w: 1, h: 1 };
// Franjas solapadas, ampliadas: para la letra pequeña o en relieve.
const FRANJAS = [
  { x: 0.05, y: 0, w: 0.9, h: 0.45 },
  { x: 0.05, y: 0.28, w: 0.9, h: 0.45 },
  { x: 0.05, y: 0.55, w: 0.9, h: 0.45 },
];

// Lecturas de una misma botella: cada una ve cosas que las otras no (en el
// banco de pruebas, juntarlas acierta más que cualquiera sola). De la primera
// foto, entera, con el contraste realzado y por franjas; de las demás
// (tomadas unas décimas después, con los brillos en otro sitio), entera.
function* pases(fotos: ImageBitmap[]): Generator<Lienzo> {
  if (!fotos.length) return;
  const entera = recortar(fotos[0], ENTERA, LADO);
  yield entera;
  yield realzar(entera);
  for (const foto of fotos.slice(1)) yield recortar(foto, ENTERA, LADO);
  for (const franja of FRANJAS) yield recortar(fotos[0], franja, LADO);
}

export async function crearLector(onProgreso: (p: number) => void): Promise<Lector> {
  // Antes de importar ppu-paddle-ocr (ver prepararOrt).
  await prepararOrt();
  const { PaddleOcrService } = await import("ppu-paddle-ocr/web");

  const [detection, recognition, charactersDictionary] = await descargar(
    [`${MODELOS}/det.onnx`, `${MODELOS}/rec-latin.onnx`, `${MODELOS}/dict-latin.txt`],
    (p) => onProgreso(p * 0.95),
  );
  const servicio: PaddleOcrService = new PaddleOcrService({
    model: { detection, recognition, charactersDictionary },
    // Solo WASM: el núcleo con WebGPU pesa el doble y no todos los móviles lo tienen.
    session: { executionProviders: ["wasm"], graphOptimizationLevel: "all" },
    // Lo que mejor fue en el banco: cada caja de texto por separado y un
    // umbral de confianza más bajo (en las etiquetas hay mucho texto pequeño).
    // (charactersDictionary lo rellena initialize() con el de model).
    recognition: { strategy: "per-box", minimumConfidence: 0.3, charactersDictionary: [] },
  });
  await servicio.initialize();
  onProgreso(1);

  return {
    async leer(fotos) {
      const lecturas: string[] = [];
      let error: unknown = null;
      for (const lienzo of pases(fotos)) {
        try {
          const r = await servicio.recognize(lienzo as HTMLCanvasElement);
          lecturas.push(limpiarTextoOcr(r.text ?? ""));
        } catch (e) {
          // Si falla una lectura, valen las demás.
          error = e;
        }
      }
      if (!lecturas.length && error) throw error;
      return juntarLecturas(lecturas);
    },
    async cerrar() {
      await servicio.destroy();
    },
  };
}
