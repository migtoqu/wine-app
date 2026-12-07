// Lector de etiquetas en el navegador: PaddleOCR (PP-OCRv5, detector +
// reconocedor latino) con onnxruntime-web en WebAssembly. Todo se sirve desde
// /vendor (scripts/copiar-paddleocr.mjs): ni la foto ni el modelo pasan por
// terceros. En el banco de pruebas acierta el doble que tesseract (ver
// docs/research/escaner-algoritmos.md, «B con PaddleOCR»).
//
// Solo para el cliente: se importa con import() desde el escáner.

import type { PaddleOcrService } from "ppu-paddle-ocr/web";
import { descargar, prepararOrt } from "./modelos";

const MODELOS = "/vendor/paddleocr-v5-latin";

export type Lector = {
  leer(imagen: HTMLCanvasElement): Promise<string>;
  cerrar(): Promise<void>;
};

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
    async leer(imagen) {
      const r = await servicio.recognize(imagen);
      return r.text ?? "";
    },
    async cerrar() {
      await servicio.destroy();
    },
  };
}
