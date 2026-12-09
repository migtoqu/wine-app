// Troceo de la voz y subtítulos WebVTT del tutorial (accesibilidad, WCAG 1.2.2). Salen de guion.json y de
// los tiempos medidos de la voz: cada fragmento de voz ('. ' y '|') es un subtítulo, con cifras en números.
import fs from "node:fs";
import path from "node:path";

/** Frases ('. ', '? ', '! ') y fragmentos ('|') de una locución. */
export function trocear(texto) {
  const out = [];
  for (const frase of texto.split(/(?<=[.?!])\s+/)) {
    const partes = frase.split("|").map((s) => s.trim()).filter(Boolean);
    partes.forEach((p, k) => out.push({ texto: p, corta: k < partes.length - 1 }));
  }
  return out;
}

// La voz lleva los números con letras (para el sintetizador); en pantalla se leen mejor en cifras.
const CIFRAS = [
  [/cuatro días/gi, "4 días"],
  [/cumple setenta/gi, "cumple 70"],
  [/once premios/gi, "11 premios"],
  [/noventa y cinco puntos/gi, "95 puntos"],
  [/cincuenta y seis euros/gi, "56 €"],
  [/cincuenta y seis/gi, "56 €"],
  [/desde veinticinco/gi, "desde 25 €"],
  [/setenta años/gi, "70 años"],
  [/diez euros/gi, "10 €"],
];
export const legible = (s) => CIFRAS.reduce((t, [re, x]) => t.replace(re, x), s);

const hms = (s) => {
  const ms = Math.round(s * 1000);
  const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor((ms % 3600000) / 60000))}:${p(Math.floor((ms % 60000) / 1000))}.${p(ms % 1000, 3)}`;
};

export function escribirSubtitulos(guion, tiempos, salida) {
  const cues = [];
  guion.escenas.forEach((e, i) => {
    const t = tiempos.escenas[i];
    const fragmentos = trocear(e.voz);
    if (fragmentos.length !== t.frases.length) throw new Error(`Escena ${e.id}: ${fragmentos.length} fragmentos y ${t.frases.length} tiempos`);
    fragmentos.forEach((f, k) => {
      const siguiente = t.frases[k + 1] ? t.inicio + t.frases[k + 1].inicio : t.fin;
      cues.push({ desde: t.inicio + t.frases[k].inicio, hasta: Math.min(siguiente, t.inicio + t.frases[k].fin + 0.6), texto: legible(f.texto) });
    });
  });
  const vtt = "WEBVTT\n\n" + cues.map((c, i) => `${i + 1}\n${hms(c.desde)} --> ${hms(c.hasta)}\n${c.texto}`).join("\n\n") + "\n";
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  fs.writeFileSync(salida, vtt);
}
