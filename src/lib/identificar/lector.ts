// Lector de etiquetas en el navegador: PaddleOCR (PP-OCRv5, detector +
// reconocedor latino) con onnxruntime-web en WebAssembly. Todo se sirve desde
// /vendor (scripts/copiar-paddleocr.mjs): ni la foto ni el modelo pasan por
// terceros. En el banco de pruebas acierta el doble que tesseract (ver
// docs/research/escaner-algoritmos.md, «B con PaddleOCR»).
//
// Solo para el cliente: se importa con import() desde el escáner.

import type { PaddleOcrService } from "ppu-paddle-ocr/web";

const MODELOS = "/vendor/paddleocr-v5-latin";

export type Lector = {
  leer(imagen: HTMLCanvasElement): Promise<string>;
  cerrar(): Promise<void>;
};

// Descarga varios ficheros a la vez informando del progreso conjunto (0-1).
// Si el servidor no da el tamaño, el progreso avanza por ficheros acabados.
async function descargar(urls: string[], onProgreso: (p: number) => void): Promise<ArrayBuffer[]> {
  const total = new Array<number>(urls.length).fill(0);
  const hecho = new Array<number>(urls.length).fill(0);
  const avisar = () => {
    const t = total.reduce((a, b) => a + b, 0);
    onProgreso(t > 0 ? hecho.reduce((a, b) => a + b, 0) / t : 0);
  };
  return Promise.all(
    urls.map(async (url, i) => {
      const r = await fetch(url);
      if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
      total[i] = Number(r.headers.get("content-length")) || 0;
      const partes: Uint8Array[] = [];
      const lector = r.body.getReader();
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        partes.push(value);
        hecho[i] += value.byteLength;
        if (!total[i]) total[i] = hecho[i];
        avisar();
      }
      const buf = new Uint8Array(hecho[i]);
      let o = 0;
      for (const p of partes) {
        buf.set(p, o);
        o += p.byteLength;
      }
      return buf.buffer;
    }),
  );
}

export async function crearLector(onProgreso: (p: number) => void): Promise<Lector> {
  // El núcleo WASM, desde /vendor; hay que fijarlo antes de importar
  // ppu-paddle-ocr, que si no lo encuentra puesto lo pide a jsDelivr.
  const ort = await import("onnxruntime-web");
  ort.env.wasm.wasmPaths = `${window.location.origin}/vendor/onnxruntime-web-${ort.env.versions.web}/`;
  ort.env.wasm.numThreads = 1;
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
