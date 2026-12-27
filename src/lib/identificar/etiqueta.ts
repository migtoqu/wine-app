// Reconocimiento de botellas: lo que se puede comprobar sin navegador ni base
// de datos. El OCR corre en el navegador (PaddleOCR, lector.ts) y la búsqueda en SQL
// (identificar_etiqueta); aquí se limpia el texto leído y se busca la añada.

export const TEXTO_MAX = 2000;
export const TEXTO_MIN = 3;

// Texto leído → líneas útiles: sin basura de OCR (líneas de símbolos sueltos o
// de una letra), espacios normalizados y como mucho TEXTO_MAX caracteres.
export function limpiarTextoOcr(texto: string): string {
  const lineas = texto
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[^\p{L}\p{N}%'.,&\-\s]+/gu, " "))
    // El lector pega a veces la cifra a la palabra: «6MESES» → «6 MESES».
    .map((l) => l.replace(/(\d)(\p{L}{4,})/gu, "$1 $2").replace(/\s+/g, " ").trim())
    .filter((l) => (l.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2);
  return lineas.join("\n").slice(0, TEXTO_MAX).trim();
}

// Varias lecturas de la misma etiqueta → un texto sin repetir líneas, con las
// de la primera lectura (la foto entera) delante.
export function juntarLecturas(lecturas: string[]): string {
  const vistas = new Set<string>();
  const lineas: string[] = [];
  for (const linea of lecturas.join("\n").split("\n")) {
    const clave = linea.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (!clave || vistas.has(clave)) continue;
    vistas.add(clave);
    lineas.push(linea);
  }
  return lineas.join("\n").slice(0, TEXTO_MAX).trim();
}

// Menciones que muchas etiquetas llevan en inglés y el catálogo en español (o
// al revés): «LIMITED EDITION» en la botella de «Lubiano Edición Limitada».
// Los patrones admiten las letras que el lector se suele dejar.
const EQUIVALENCIAS: [RegExp, RegExp, string, string][] = [
  [/\blimited?\s+editi?o?n\b/iu, /\bedici[oó]n\s+limitada\b/iu, "LIMITED EDITION", "EDICIÓN LIMITADA"],
  [/\bspecial\s+editi?o?n\b/iu, /\bedici[oó]n\s+especial\b/iu, "SPECIAL EDITION", "EDICIÓN ESPECIAL"],
];

// Texto para buscar: el leído más la mención en el otro idioma, si falta.
export function conEquivalencias(texto: string): string {
  const extra = EQUIVALENCIAS.flatMap(([ingles, espanol, enIngles, enEspanol]) => {
    const hayIngles = ingles.test(texto);
    const hayEspanol = espanol.test(texto);
    if (hayIngles === hayEspanol) return [];
    return [hayIngles ? enEspanol : enIngles];
  });
  // Delante: la búsqueda recorta los textos largos por el final.
  return [...extra, texto].join("\n");
}

// Año de cosecha impreso en la etiqueta: el más reciente entre 1900 y el año
// en curso (en la letra pequeña aparecen a veces años de fundación más viejos).
export function detectarAnada(texto: string, anioActual = new Date().getFullYear()): number | null {
  let mejor: number | null = null;
  for (const m of texto.matchAll(/(?<![\p{N}])(19\d{2}|20\d{2})(?![\p{N}])/gu)) {
    const anio = Number(m[1]);
    if (anio < 1900 || anio > anioActual) continue;
    if (mejor === null || anio > mejor) mejor = anio;
  }
  return mejor;
}

// ¿Hay texto suficiente para buscar? (lo mismo exige la función SQL).
export function textoBuscable(texto: string): boolean {
  return (texto.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= TEXTO_MIN;
}
