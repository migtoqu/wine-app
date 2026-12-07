// Texto de un PDF con su posición, para leer tablas (pdf.js, sin ejecutar nada del documento).
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/** Un trozo de texto de una página: esquina inferior izquierda (puntos PDF, y hacia arriba), ancho y cuerpo. */
export interface TrozoPdf {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  texto: string;
}

/** Trozos de texto no vacíos de cada página, en el orden del documento. */
export async function trozosPdf(bytes: Uint8Array): Promise<TrozoPdf[][]> {
  // pdf.js se queda con el búfer: se le pasa una copia.
  const tarea = getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    disableFontFace: true,
    useSystemFonts: false,
  });
  const doc = await tarea.promise;
  try {
    const paginas: TrozoPdf[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pagina = await doc.getPage(n);
      const contenido = await pagina.getTextContent();
      const trozos: TrozoPdf[] = [];
      for (const it of contenido.items) {
        if (!("str" in it) || !it.str.trim()) continue;
        const [, , , d, x, y] = it.transform as number[];
        trozos.push({ x: x!, y: y!, ancho: it.width, alto: Math.abs(d!) || it.height, texto: it.str });
      }
      paginas.push(trozos);
      pagina.cleanup();
    }
    return paginas;
  } finally {
    await tarea.destroy();
  }
}
