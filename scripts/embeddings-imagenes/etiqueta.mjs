// Zona de la etiqueta de una foto de botella del catálogo: lo que encuadra el
// usuario al escanear.
//
// Se quita el fondo liso. Si queda una botella sola (alta y estrecha), la
// etiqueta está en el 60 % de abajo. Si no, la foto lleva fondo (una mesa, un
// viñedo, una copa, varias botellas): un detector busca la botella y se recorta
// el 60 % de abajo de ella. Sin esto la huella era casi toda de la mesa: el
// acierto con fotos de cerca de esos vinos era del 52 %, y así es del 92 %
// (docs/research/escaner-algoritmos.md).
import { pipeline, RawImage } from "@huggingface/transformers";
import sharp from "sharp";

// YOLOS tiny (Apache 2.0), entrenado con COCO, que tiene la clase «bottle».
const DETECTOR = "Xenova/yolos-tiny";
const REVISION = "4c9a10a995f309a4183e74e0f5e9963418e7462d";

export async function crearDetector() {
  const detectar = await pipeline("object-detection", DETECTOR, { revision: REVISION, dtype: "fp32" });
  return async (jpg) => {
    const img = await RawImage.fromBlob(new Blob([jpg], { type: "image/jpeg" }));
    const objetos = await detectar(img, { threshold: 0.6 });
    return elegirBotella(objetos, img.width, img.height);
  };
}

// La botella principal: la más grande de las que están de pie y ocupan al
// menos el 30 % del alto. null si no hay ninguna.
export function elegirBotella(objetos, ancho, alto) {
  const cajas = objetos
    .filter((o) => o.label === "bottle")
    .map(({ score, box }) => {
      const x = Math.max(0, box.xmin);
      const y = Math.max(0, box.ymin);
      return { score, x, y, w: Math.min(ancho, box.xmax) - x, h: Math.min(alto, box.ymax) - y };
    })
    .filter((c) => c.h >= alto * 0.3 && c.h > c.w * 1.6);
  return cajas.sort((a, b) => b.score * b.w * b.h - a.score * a.w * a.h)[0] ?? null;
}

const recortar = (img, x, y, w, h) =>
  sharp(img)
    .extract({ left: Math.floor(x), top: Math.floor(y), width: Math.floor(w), height: Math.floor(h) })
    .jpeg({ quality: 95 })
    .toBuffer();

export async function zonaEtiqueta(jpg, detectar) {
  const { data, info } = await sharp(jpg)
    .trim({ threshold: 20 })
    .jpeg({ quality: 95 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => sharp(jpg).jpeg({ quality: 95 }).toBuffer({ resolveWithObject: true }));
  const { width: w, height: h } = info;
  if (h > w * 1.6) return recortar(data, 0, h * 0.4, w, h * 0.6);
  const b = await detectar(jpg);
  if (b) return recortar(jpg, b.x, b.y + b.h * 0.4, b.w, b.h * 0.6);
  // Sin botella reconocible (tumbada, solo la etiqueta…): el centro bajo.
  if (h > w * 1.15) return recortar(data, w * 0.1, h * 0.35, w * 0.8, h * 0.62);
  return data;
}
