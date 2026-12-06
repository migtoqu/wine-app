import sharp from "sharp";
import { azar } from "./lib.mjs";

// Foto de móvil simulada, como la haría alguien enfocando la etiqueta: se
// quita el fondo blanco del packshot, se encuadra de la mitad de la botella
// hacia abajo (donde va la etiqueta), sobre un fondo de mesa/pared, algo
// girada, con otra luz, desenfoque, ruido de sensor y JPEG.
export async function simularMovil(origen, destino, semilla) {
  const r = azar(semilla);
  const recortada = await sharp(origen).trim({ threshold: 20 }).toBuffer({ resolveWithObject: true });
  const w = recortada.info.width;
  const h = recortada.info.height;
  // Botella alta: encuadre de la etiqueta (del 25-45 % al 85-100 % del alto).
  // Imagen ancha (estuche, varias botellas): se deja entera.
  let pieza = recortada.data;
  if (h > w * 1.6) {
    const top = Math.round(h * (0.25 + 0.2 * r()));
    const bottom = Math.round(h * (0.85 + 0.15 * r()));
    pieza = await sharp(recortada.data).extract({ left: 0, top, width: w, height: bottom - top }).toBuffer();
  }
  const pm = await sharp(pieza).metadata();
  const base = [
    [196, 170, 140], [120, 95, 75], [225, 225, 220], [70, 75, 85], [180, 160, 130],
  ][Math.floor(r() * 5)];
  const margen = 1.1 + 0.4 * r();
  const W = Math.round(Math.max(pm.width * margen * 1.4, pm.height * 0.6));
  const H = Math.round(pm.height * (1.05 + 0.2 * r()));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="${r().toFixed(2)}" y2="1">
    <stop offset="0" stop-color="rgb(${base.map((c) => Math.min(255, c + 30)).join(",")})"/>
    <stop offset="1" stop-color="rgb(${base.map((c) => Math.max(0, c - 40)).join(",")})"/>
    </linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  const left = Math.round((W - pm.width) * (0.3 + 0.4 * r()));
  const top = Math.round((H - pm.height) * r());
  // El blanco del packshot se vuelve transparente: queda la botella sobre el fondo.
  const conAlfa = await sharp(pieza).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = conAlfa.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i] > 247 && px[i + 1] > 247 && px[i + 2] > 247) px[i + 3] = 0;
  }
  const botella = await sharp(px, { raw: { width: conAlfa.info.width, height: conAlfa.info.height, channels: 4 } }).png().toBuffer();
  const compuesta = await sharp(Buffer.from(svg))
    .composite([{ input: botella, left, top }])
    .png()
    .toBuffer();
  const fondo = { r: base[0], g: base[1], b: base[2], alpha: 1 };
  const buf = await sharp(compuesta)
    .rotate((r() - 0.5) * 12, { background: fondo })
    .modulate({ brightness: 0.8 + 0.35 * r(), saturation: 0.8 + 0.4 * r(), hue: Math.round((r() - 0.5) * 16) })
    .blur(0.4 + 1.0 * r())
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const d = buf.data;
  const amp = 5 + 8 * r();
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, d[i] + (r() - 0.5) * 2 * amp));
  const { width, height, channels } = buf.info;
  await sharp(d, { raw: { width, height, channels } })
    .resize({ width: 1600, height: 1600, fit: "inside" })
    .jpeg({ quality: 60 + Math.round(20 * r()) })
    .toFile(destino);
}
