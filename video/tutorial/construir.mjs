#!/usr/bin/env node
// Construye el tutorial «El vino de papá» a partir de guion.json, todo en local y gratis
// (mismo flujo que el vídeo de Equus Nova en horse-website-template):
//   1. Locución frase a frase, con caché por texto/voz/motor. Motor «localai» (por defecto): una voz de
//      Voicebox, p. ej. la clonada del usuario, con `bin/localai speak` de local-ai-studio (ruta en
//      LOCALAI_STUDIO). Motor «kokoro»: voz sintética de Kokoro con tts.py.
//   2. Tiempos de cada escena y de sus eventos → assets/tiempos.{js,json}.
//   3. Música procedural (musica.mjs) sobre esos tiempos.
//   4. Mezcla con ffmpeg: voz tratada + música que se aparta cuando habla (sidechain), -14 LUFS.
//   5. Render de index.html con HyperFrames (Chrome headless), unión con el audio, versión web,
//      póster y subtítulos en public/video/.
//
//   node video/tutorial/construir.mjs               # todo
//   node video/tutorial/construir.mjs --draft        # render rápido para revisar
//   node video/tutorial/construir.mjs --solo-audio  # pasos 1-4
//
// Requisito, una vez por máquina (la voz):
//   python3 -m venv ~/.cache/hyperframes/tts/venv && ~/.cache/hyperframes/tts/venv/bin/pip install kokoro-onnx soundfile numpy
//   npx hyperframes@0.8.147 tts "hola" -v ef_dora -o /tmp/hola.wav   # descarga los modelos
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generar } from "./musica.mjs";
import { escribirSubtitulos, legible, trocear } from "./subtitulos.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(DIR, "..", "..");
const PY = path.join(os.homedir(), ".cache", "hyperframes", "tts", "venv", "bin", "python");
const AUDIO = path.join(DIR, "audio");
const RENDERS = path.join(DIR, "renders");
const PUBLICO = path.join(RAIZ, "public", "video");
const NOMBRE = "tutorial";
const draft = process.argv.includes("--draft");
const soloAudio = process.argv.includes("--solo-audio");

const ejecutar = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 26, ...opts });
const duracion = (f) => Number(ejecutar("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).trim());
const r3 = (x) => Math.round(x * 1000) / 1000;

const STUDIO = process.env.LOCALAI_STUDIO ?? path.join(os.homedir(), "Desktop", "Repositorios", "local-ai-studio");
const guion0 = JSON.parse(fs.readFileSync(path.join(DIR, "guion.json"), "utf8"));
const motor = guion0.voz.motor ?? "localai";
if (motor === "localai" && !fs.existsSync(path.join(STUDIO, "bin", "localai"))) {
  console.error(`✗ No encuentro local-ai-studio en ${STUDIO} (variable LOCALAI_STUDIO).`);
  process.exit(1);
}
if (motor === "kokoro" && !fs.existsSync(PY)) {
  console.error("✗ Falta el entorno de voz (ver la cabecera de este archivo).");
  process.exit(1);
}

const guion = JSON.parse(fs.readFileSync(path.join(DIR, "guion.json"), "utf8"));
const { voz } = guion;
fs.mkdirSync(path.join(AUDIO, "voz"), { recursive: true });

// ── 1. Locución.
const clips = [];
for (const e of guion.escenas) {
  for (const [i, f] of trocear(e.voz).entries()) {
    const hash = crypto.createHash("sha1").update(`${motor}|${f.texto}|${voz.id}|${voz.velocidad}|${voz.semilla ?? ""}`).digest("hex").slice(0, 10);
    const wav = path.join(AUDIO, "voz", `${e.id}-${i}-${hash}.wav`);
    if (!fs.existsSync(wav)) {
      process.stdout.write(`  voz ${e.id}#${i}: «${f.texto}»… `);
      if (motor === "kokoro") ejecutar(PY, ["-I", path.join(DIR, "tts.py"), f.texto, voz.id, String(voz.velocidad), wav]);
      else {
        const crudo = `${wav}.crudo.wav`;
        const args = ["speak", f.texto, "--voice", voz.id, "--language", "es", "--out", crudo];
        if (voz.semilla != null) args.push("--seed", String(voz.semilla));
        ejecutar(path.join(STUDIO, "bin", "localai"), args);
        // Silencios de los extremos fuera (deja ~30 ms) y, si se pide, un poco más de ritmo.
        const tempo = voz.velocidad && voz.velocidad !== 1 ? `,atempo=${voz.velocidad}` : "";
        ejecutar("ffmpeg", ["-y", "-v", "error", "-i", crudo, "-af",
          `silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse${tempo}`,
          "-ar", "24000", "-ac", "1", wav]);
        fs.rmSync(crudo);
      }
      console.log("ok");
    }
    clips.push({ escena: e.id, i, texto: f.texto, wav, dur: duracion(wav), corta: f.corta });
  }
}

// ── 2. Tiempos.
const escenas = [];
let t = 0;
for (const [n, e] of guion.escenas.entries()) {
  const inicio = r3(t);
  const frases = [];
  // J-cut: la voz de la escena entra antes del corte de imagen, sin pisar la frase anterior.
  const finAnterior = clips.filter((c) => c.t != null).reduce((m, c) => Math.max(m, c.t + c.dur), 0);
  let v = n === 0 ? guion.entrada : Math.max(inicio + voz.retardo - (voz.jcut ?? 0), finAnterior + voz.pausaFrase);
  for (const c of clips.filter((c) => c.escena === e.id)) {
    frases.push({ inicio: r3(v - inicio), fin: r3(v - inicio + c.dur), texto: legible(c.texto) });
    c.t = v;
    v += c.dur + (c.corta ? voz.pausaCorta : voz.pausaFrase);
  }
  const fin = frases.at(-1).fin + inicio + e.cola;
  const eventos = {};
  for (const [k, val] of Object.entries(e.eventos ?? {})) {
    if (typeof val === "number") { eventos[k] = val; continue; }
    const m = /^f(\d+)([+-][\d.]+)?$/.exec(val);
    if (!m || !frases[m[1]]) throw new Error(`Evento ${e.id}.${k} = "${val}" no válido (frases: ${frases.length})`);
    eventos[k] = r3(frases[m[1]].inicio + Number(m[2] ?? 0));
  }
  escenas.push({ id: e.id, capitulo: e.capitulo, inicio, fin: r3(fin), duracion: r3(fin - inicio), frases, eventos });
  t = fin;
}
const total = r3(escenas.at(-1).fin);
const tiempos = { duracion: total, escenas };
fs.writeFileSync(path.join(DIR, "assets", "tiempos.json"), JSON.stringify(tiempos, null, 2) + "\n");
fs.writeFileSync(path.join(DIR, "assets", "tiempos.js"), `// Generado por construir.mjs desde guion.json. No editar.\nwindow.TIEMPOS = ${JSON.stringify(tiempos)};\n`);
console.log(`✓ tiempos: ${total.toFixed(2)} s · ${escenas.map((e) => `${e.id} ${e.inicio.toFixed(1)}`).join(" · ")}`);

const html = path.join(DIR, "index.html");
fs.writeFileSync(html, fs.readFileSync(html, "utf8").replace(/(id="root"[^>]*data-duration=")[\d.]+"/, `$1${total}"`));

// ── 3. Música.
const musica = path.join(AUDIO, "musica.wav");
generar(tiempos, musica, { efectos: !guion.efectos });
console.log("✓ música procedural");

// ── 4. Mezcla.
const pistaVoz = path.join(AUDIO, "voz.wav");
const entradas = clips.flatMap((c) => ["-i", c.wav]);
const retardos = clips.map((c, k) => `[${k}:a]aresample=48000,adelay=${Math.round(c.t * 1000)}:all=1[v${k}]`).join(";");
ejecutar("ffmpeg", ["-y", "-v", "error", ...entradas, "-filter_complex",
  `${retardos};${clips.map((_, k) => `[v${k}]`).join("")}amix=inputs=${clips.length}:normalize=0,apad=whole_dur=${total}[out]`,
  "-map", "[out]", "-ac", "1", "-t", String(total), pistaVoz]);
// Efectos de sonido (assets/sfx, hechos con earshot vía local-ai-studio) en sus eventos. «adelanto»
// los coloca antes del impacto visual; «fin» pone el pico del sonido justo en el corte.
const pistaSfx = path.join(AUDIO, "sfx.wav");
{
  const E = Object.fromEntries(escenas.map((e) => [e.id, e]));
  const pico = (f) => {
    const raw = execFileSync("ffmpeg", ["-v", "error", "-i", f, "-ac", "1", "-f", "f32le", "-"], { maxBuffer: 1 << 26 });
    const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    let k = 0;
    for (let i = 1; i < x.length; i++) if (Math.abs(x[i]) > Math.abs(x[k])) k = i;
    return k / 48000;
  };
  const cues = (guion.efectos ?? []).map((c) => {
    const [id, evento] = c.en.split(".");
    if (!E[id] || (evento && E[id].eventos[evento] == null)) throw new Error(`Efecto en «${c.en}» no válido`);
    const t0 = E[id].inicio + (evento ? E[id].eventos[evento] : 0);
    const f = path.join(DIR, "assets", "sfx", `${c.sonido}.wav`);
    const adelanto = c.adelanto === "fin" ? pico(f) : c.adelanto ?? 0;
    return { f, t: Math.max(0, t0 - adelanto), vol: c.vol ?? 0.5 };
  });
  if (cues.length) {
    ejecutar("ffmpeg", ["-y", "-v", "error", ...cues.flatMap((c) => ["-i", c.f]), "-filter_complex",
      `${cues.map((c, k) => `[${k}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${c.vol},adelay=${Math.round(c.t * 1000)}:all=1[s${k}]`).join(";")};` +
      `${cues.map((_, k) => `[s${k}]`).join("")}amix=inputs=${cues.length}:normalize=0,apad=whole_dur=${total}[out]`,
      "-map", "[out]", "-t", String(total), pistaSfx]);
  } else {
    ejecutar("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", String(total), pistaSfx]);
  }
  console.log(`✓ efectos (${cues.length})`);
}
const mezcla = path.join(AUDIO, "mezcla.wav");
ejecutar("ffmpeg", ["-y", "-v", "error", "-i", pistaVoz, "-i", musica, "-i", pistaSfx, "-filter_complex",
  "[0:a]volume=1.8,highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=2.5,equalizer=f=250:t=q:w=1:g=-2,acompressor=threshold=0.1:ratio=3:attack=8:release=120:makeup=2," +
  "aecho=0.8:0.5:30:0.06,aformat=channel_layouts=stereo,asplit=2[voz][sc];" +
  "[1:a]aresample=48000,volume=0.5[mus];[mus][sc]sidechaincompress=threshold=0.015:ratio=8:attack=20:release=400[musd];" +
  "[2:a]aresample=48000,volume=0.55[sfx];[voz][musd][sfx]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000[out]",
  "-map", "[out]", "-t", String(total), mezcla]);
console.log("✓ mezcla (-14 LUFS)");
escribirSubtitulos(guion, tiempos, path.join(PUBLICO, `${NOMBRE}.vtt`));
console.log("✓ subtítulos");
if (soloAudio) process.exit(0);

// ── 5. Render y unión.
fs.mkdirSync(RENDERS, { recursive: true });
fs.mkdirSync(PUBLICO, { recursive: true });
const mudo = path.join(RENDERS, `${NOMBRE}-mudo.mp4`);
ejecutar("npx", ["--yes", "hyperframes@0.8.147", "render", DIR, "-o", mudo, "--quality", draft ? "draft" : "standard", "--fps", "30"], {
  stdio: "inherit", env: { ...process.env, HYPERFRAMES_SKIP_SKILLS: "1", DO_NOT_TRACK: "1" },
});
const master = path.join(RENDERS, `${NOMBRE}.mp4`);
ejecutar("ffmpeg", ["-y", "-v", "error", "-i", mudo, "-i", mezcla, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
  "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", master]);
fs.rmSync(mudo);
// Versión web: 720×1280, H.264 + AAC, inicio rápido. Es la que se sirve en la portada.
const web = path.join(PUBLICO, `${NOMBRE}.mp4`);
ejecutar("ffmpeg", ["-y", "-v", "error", "-i", master, "-vf", "scale=720:1280:flags=lanczos", "-c:v", "libx264", "-crf", "26", "-preset", "slow",
  "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", web]);
// Póster: el sello «FALTAN 4 DÍAS» del gancho.
const poster = escenas[0].inicio + escenas[0].eventos.sello + 0.8;
ejecutar("ffmpeg", ["-y", "-v", "error", "-ss", String(poster), "-i", master, "-frames:v", "1", "-vf", "scale=720:1280", "-q:v", "4",
  path.join(PUBLICO, `${NOMBRE}.jpg`)]);
console.log(`\n✓ ${path.relative(RAIZ, web)} (${duracion(web).toFixed(1)} s, ${(fs.statSync(web).size / 1e6).toFixed(1)} MB), póster y subtítulos`);
