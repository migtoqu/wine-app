// Web Worker del escáner. Se arranca uno por tarea (texto e imagen) para que
// trabajen de verdad a la vez y la pantalla no se quede congelada.

import type { Peticion, Respuesta } from "./protocolo";

type Proceso = (fotos: ImageBitmap[]) => Promise<string | number[][]>;

const hilo = self as unknown as {
  postMessage(r: Respuesta): void;
  onmessage: ((e: MessageEvent<Peticion>) => void) | null;
};

let proceso: Promise<Proceso> | null = null;
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));

hilo.onmessage = async ({ data }) => {
  if (data.tipo === "crear") {
    const avisar = (p: number) => hilo.postMessage({ tipo: "progreso", p });
    proceso =
      data.tarea === "texto"
        ? import("./lector").then(async (m) => {
            const lector = await m.crearLector(avisar);
            return (fotos) => lector.leer(fotos);
          })
        : import("./imagen").then(async (m) => {
            const buscador = await m.crearBuscadorImagen(avisar);
            return (fotos) => buscador.huellas(fotos);
          });
    try {
      await proceso;
      hilo.postMessage({ tipo: "listo" });
    } catch (e) {
      hilo.postMessage({ tipo: "sin-modelo", error: mensaje(e) });
    }
    return;
  }
  try {
    if (!proceso) throw new Error("sin modelo");
    const resultado = await (await proceso)(data.fotos);
    hilo.postMessage({ tipo: "hecho", id: data.id, resultado });
  } catch (e) {
    hilo.postMessage({ tipo: "fallo", id: data.id, error: mensaje(e) });
  } finally {
    data.fotos.forEach((f) => f.close());
  }
};
