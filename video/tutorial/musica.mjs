// Música y efectos procedurales del tutorial, sintetizados en JavaScript (sin muestras ni licencias).
// Cálida y tranquila: pad de cuerdas suaves + notas de piano eléctrico + pulso grave, con un arco por
// escena (intensidad) y efectos en los eventos del guion (toques, obturador, sello, avisos de chat).
import fs from "node:fs";

const SR = 48000;
const BPM = 84;
// Progresión (La menor → Fa → Do → Sol), dos compases por acorde.
const ACORDES = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [48, 52, 55], // C
  [55, 59, 62], // G
];
const INTENSIDAD = { gancho: 1, contexto: 1, escaner: 2, premios: 3, precio: 3, bodega: 4, lista: 3, sabado: 4, cierre: 5 };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function generar(tiempos, salida, { efectos = true } = {}) {
  const n = Math.ceil(tiempos.duracion * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const esc = Object.fromEntries(tiempos.escenas.map((e) => [e.id, e]));
  const escenaEn = (t) => tiempos.escenas.findLast((e) => t >= e.inicio) ?? tiempos.escenas[0];
  const nivel = (t) => (INTENSIDAD[escenaEn(t).id] ?? 2) / 5;
  const beat = 60 / BPM;

  const sumar = (i, l, r = l) => {
    if (i >= 0 && i < n) { L[i] += l; R[i] += r; }
  };

  // Pad: tres voces con dos osciladores desafinados, ataque lento.
  const compas = beat * 4;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const a = ACORDES[Math.floor(t / (compas * 2)) % ACORDES.length];
    const dentro = (t % (compas * 2)) / (compas * 2);
    const env = Math.min(1, dentro * 6) * Math.min(1, (1 - dentro) * 10 + 0.4);
    const amp = 0.028 * (0.5 + nivel(t)) * env * Math.min(1, t / 1.5);
    let l = 0, r = 0;
    for (const m of a) {
      const f = hz(m);
      l += Math.sin(2 * Math.PI * f * 0.998 * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t);
      r += Math.sin(2 * Math.PI * f * 1.002 * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.001 * t);
    }
    sumar(i, l * amp, r * amp);
  }

  // Notas de piano eléctrico: arpegio en corcheas a partir de la escena del escáner.
  const nota = (t0, m, vol, dur = 1.2) => {
    const f = hz(m);
    const i0 = Math.floor(t0 * SR);
    for (let k = 0; k < dur * SR; k++) {
      const t = k / SR;
      const e = Math.exp(-t * 3.2) * Math.min(1, t * 400);
      const s = (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-t * 8)) * e * vol;
      sumar(i0 + k, s * 0.9, s * 1.1);
    }
  };
  for (let t = esc.escaner.inicio; t < tiempos.duracion - 2; t += beat / 2) {
    const a = ACORDES[Math.floor(t / (compas * 2)) % ACORDES.length];
    const paso = Math.round(t / (beat / 2));
    const m = a[[0, 1, 2, 1][paso % 4]] + 12;
    nota(t, m, 0.022 * (0.4 + nivel(t)));
  }

  // Pulso grave suave (bombo afelpado) desde «premios».
  for (let t = esc.premios.inicio; t < esc.cierre.inicio + 1; t += beat) {
    const i0 = Math.floor(t * SR);
    const v = 0.09 * nivel(t);
    for (let k = 0; k < 0.35 * SR; k++) {
      const tt = k / SR;
      sumar(i0 + k, Math.sin(2 * Math.PI * (55 + 60 * Math.exp(-tt * 30)) * tt) * Math.exp(-tt * 9) * v);
    }
  }

  // Efectos en los eventos.
  const ev = (id, k) => esc[id].inicio + esc[id].eventos[k];
  const toque = (t0) => {
    const i0 = Math.floor(t0 * SR);
    for (let k = 0; k < 0.06 * SR; k++) {
      const tt = k / SR;
      sumar(i0 + k, Math.sin(2 * Math.PI * 1800 * tt) * Math.exp(-tt * 90) * 0.12);
    }
  };
  const ruido = (t0, dur, vol, decay) => {
    let semilla = 1;
    const i0 = Math.floor(t0 * SR);
    for (let k = 0; k < dur * SR; k++) {
      semilla = (semilla * 16807) % 2147483647;
      sumar(i0 + k, ((semilla / 2147483647) * 2 - 1) * Math.exp(-(k / SR) * decay) * vol);
    }
  };
  const campana = (t0, m, vol = 0.07) => nota(t0, m, vol, 1.6);
  const golpe = (t0) => {
    const i0 = Math.floor(t0 * SR);
    for (let k = 0; k < 0.5 * SR; k++) {
      const tt = k / SR;
      sumar(i0 + k, Math.sin(2 * Math.PI * (48 + 90 * Math.exp(-tt * 25)) * tt) * Math.exp(-tt * 6) * 0.25);
    }
  };

  if (efectos) {
  campana(ev("gancho", "chat"), 88);
  campana(ev("gancho", "chat") + 0.09, 93);
  golpe(ev("gancho", "sello"));
  campana(ev("contexto", "chat"), 88);
  campana(ev("contexto", "chat") + 0.09, 93);
  toque(ev("escaner", "toque"));
  ruido(ev("escaner", "disparo"), 0.12, 0.18, 40); // obturador
  ruido(ev("escaner", "disparo") + 0.07, 0.08, 0.12, 60);
  campana(ev("escaner", "resultado"), 81, 0.08);
  campana(ev("premios", "once"), 84, 0.05);
  campana(ev("premios", "puntos"), 88, 0.06);
  toque(ev("precio", "barato"));
  toque(ev("bodega", "toque"));
  campana(ev("bodega", "cata"), 84, 0.05);
  toque(ev("lista", "compartir"));
  campana(ev("lista", "javi"), 88);
  campana(ev("lista", "javi") + 0.09, 93);
  golpe(ev("sabado", "hoy"));
  campana(ev("cierre", "papa"), 88);
  campana(ev("cierre", "papa") + 0.09, 93);
  }
  // Acorde final.
  for (const m of [57, 64, 69, 72, 76]) nota(ev("cierre", "marca"), m, 0.05, 3);

  // Fundido de salida y escritura WAV 16 bits estéreo.
  const fade = Math.floor(1.2 * SR);
  for (let k = 0; k < fade; k++) {
    const g = k / fade;
    L[n - 1 - k] *= g;
    R[n - 1 - k] *= g;
  }
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  const c = (x) => Math.max(-1, Math.min(1, Math.tanh(x * 1.2)));
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(c(L[i]) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(c(R[i]) * 32767), 46 + i * 4);
  }
  fs.writeFileSync(salida, buf);
}
