// Lienzos y retoques de imagen del escáner. Vale igual en la página y en un
// Web Worker (allí no hay document: se usa OffscreenCanvas).
//
// Solo para el cliente.

export type Lienzo = HTMLCanvasElement | OffscreenCanvas;
type Contexto = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function crearLienzo(w: number, h: number): Lienzo {
  if (typeof document === "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function contexto(c: Lienzo): Contexto {
  const ctx = c.getContext("2d", { willReadFrequently: true }) as Contexto | null;
  if (!ctx) throw new Error("sin contexto 2D");
  return ctx;
}

// Trozo de la foto (fracciones 0-1 de su tamaño) en un lienzo nuevo cuyo lado
// mayor es `lado`. Amplía como mucho al triple.
export function recortar(
  foto: ImageBitmap | Lienzo,
  zona: { x: number; y: number; w: number; h: number },
  lado: number,
): Lienzo {
  const x = foto.width * zona.x;
  const y = foto.height * zona.y;
  const w = foto.width * zona.w;
  const h = foto.height * zona.h;
  const escala = Math.min(3, lado / Math.max(w, h));
  const c = crearLienzo(Math.max(1, Math.round(w * escala)), Math.max(1, Math.round(h * escala)));
  const ctx = contexto(c);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(foto, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

// Realce de contraste por zonas (CLAHE) en grises: saca las letras doradas o
// en relieve que se confunden con el papel, y compensa brillos y sombras.
// Divide la imagen en 6×6 zonas, ecualiza cada una con el contraste limitado
// e interpola entre zonas vecinas para que no se noten los bordes.
export function realzar(origen: Lienzo, zonas = 6, limite = 3): Lienzo {
  const { width: w, height: h } = origen;
  const datos = contexto(origen).getImageData(0, 0, w, h);
  const px = datos.data;
  const gris = new Uint8Array(w * h);
  for (let i = 0; i < gris.length; i++) {
    gris[i] = (px[i * 4] * 299 + px[i * 4 + 1] * 587 + px[i * 4 + 2] * 114) / 1000;
  }
  const tablas = ecualizarZonas(gris, w, h, zonas, limite);
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, Math.min(zonas - 1, ((y + 0.5) * zonas) / h - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(zonas - 1, y0 + 1);
    const ay = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(zonas - 1, ((x + 0.5) * zonas) / w - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(zonas - 1, x0 + 1);
      const ax = fx - x0;
      const i = y * w + x;
      const g = gris[i];
      const v =
        (1 - ay) * ((1 - ax) * tablas[y0 * zonas + x0][g] + ax * tablas[y0 * zonas + x1][g]) +
        ay * ((1 - ax) * tablas[y1 * zonas + x0][g] + ax * tablas[y1 * zonas + x1][g]);
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
    }
  }
  const c = crearLienzo(w, h);
  contexto(c).putImageData(datos, 0, 0);
  return c;
}

// Por cada zona, la tabla gris → gris ecualizado.
export function ecualizarZonas(gris: Uint8Array, w: number, h: number, zonas: number, limite: number): Uint8Array[] {
  const tablas: Uint8Array[] = [];
  for (let zy = 0; zy < zonas; zy++) {
    for (let zx = 0; zx < zonas; zx++) {
      const x0 = Math.floor((zx * w) / zonas);
      const x1 = Math.floor(((zx + 1) * w) / zonas);
      const y0 = Math.floor((zy * h) / zonas);
      const y1 = Math.floor(((zy + 1) * h) / zonas);
      const hist = new Float64Array(256);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[gris[y * w + x]]++;
      const n = Math.max(1, (x1 - x0) * (y1 - y0));
      // Lo que pasa del límite se reparte entre todos los tonos.
      const tope = (limite * n) / 256;
      let sobra = 0;
      for (let k = 0; k < 256; k++) {
        if (hist[k] > tope) {
          sobra += hist[k] - tope;
          hist[k] = tope;
        }
      }
      const tabla = new Uint8Array(256);
      let suma = 0;
      for (let k = 0; k < 256; k++) {
        suma += hist[k] + sobra / 256;
        tabla[k] = Math.min(255, Math.round((suma / n) * 255));
      }
      tablas.push(tabla);
    }
  }
  return tablas;
}
