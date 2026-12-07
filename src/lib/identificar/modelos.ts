// Lo común a los dos modelos del escáner que corren en el navegador (lector de
// texto e imagen): onnxruntime-web con el núcleo WASM servido desde /vendor y
// la descarga de modelos con progreso y caché.
//
// Solo para el cliente.

let ortListo: Promise<typeof import("onnxruntime-web")> | null = null;

// onnxruntime-web con el núcleo desde /vendor (scripts/copiar-paddleocr.mjs).
// Hay que llamarlo antes de importar ppu-paddle-ocr, que si no encuentra
// wasmPaths puesto lo pide a jsDelivr.
export function prepararOrt() {
  ortListo ??= import("onnxruntime-web").then((ort) => {
    ort.env.wasm.wasmPaths = `${window.location.origin}/vendor/onnxruntime-web-${ort.env.versions.web}/`;
    ort.env.wasm.numThreads = 1;
    return ort;
  });
  return ortListo;
}

const CACHE = "wine-app-modelos-v1";

// Descarga varios ficheros a la vez informando del progreso conjunto (0-1).
// Con `cachear`, se guardan en Cache Storage y la próxima vez salen de ahí
// (para los modelos que no se sirven desde /vendor).
export async function descargar(
  urls: string[],
  onProgreso: (p: number) => void,
  { cachear = false } = {},
): Promise<ArrayBuffer[]> {
  const cache = cachear && "caches" in window ? await caches.open(CACHE).catch(() => null) : null;
  const total = new Array<number>(urls.length).fill(0);
  const hecho = new Array<number>(urls.length).fill(0);
  const avisar = () => {
    const t = total.reduce((a, b) => a + b, 0);
    onProgreso(t > 0 ? hecho.reduce((a, b) => a + b, 0) / t : 0);
  };
  return Promise.all(
    urls.map(async (url, i) => {
      const guardada = await cache?.match(url);
      if (guardada) {
        const buf = await guardada.arrayBuffer();
        total[i] = hecho[i] = buf.byteLength;
        avisar();
        return buf;
      }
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
        if (total[i] < hecho[i]) total[i] = hecho[i];
        avisar();
      }
      const buf = new Uint8Array(hecho[i]);
      let o = 0;
      for (const p of partes) {
        buf.set(p, o);
        o += p.byteLength;
      }
      // Si no cabe en la caché, no pasa nada: se descargará otra vez.
      await cache?.put(url, new Response(buf.slice())).catch(() => {});
      return buf.buffer;
    }),
  );
}
