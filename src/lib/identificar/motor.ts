// Los dos algoritmos del escáner (leer la etiqueta y comparar la foto), cada
// uno en su propio hilo. Si el navegador no puede (sin Worker u
// OffscreenCanvas, o el hilo no arranca), hacen lo mismo en la página.
//
// Solo para el cliente.

import type { Peticion, Respuesta, Resultados, Tarea } from "./protocolo";

export type Motor<T extends Tarea> = {
  procesar(fotos: ImageBitmap[]): Promise<Resultados[T]>;
  cerrar(): void;
};

type Avisar = (p: number) => void;

function enHilo<T extends Tarea>(tarea: T, avisar: Avisar): Promise<Motor<T>> {
  return new Promise((resolver, rechazar) => {
    const w = new Worker(new URL("./trabajador.ts", import.meta.url), { type: "module" });
    const enviar = (p: Peticion, t: Transferable[] = []) => w.postMessage(p, t);
    const pendientes = new Map<number, { ok: (r: Resultados[T]) => void; mal: (e: Error) => void }>();
    let siguiente = 0;
    const caer = (e: Error) => {
      w.terminate();
      pendientes.forEach((p) => p.mal(e));
      pendientes.clear();
      rechazar(e);
    };
    w.onerror = (e) => caer(new Error(e.message || "el hilo ha fallado"));
    w.onmessage = ({ data }: MessageEvent<Respuesta>) => {
      if (data.tipo === "progreso") avisar(data.p);
      else if (data.tipo === "sin-modelo") caer(new Error(data.error));
      else if (data.tipo === "listo") {
        resolver({
          async procesar(fotos) {
            // Copias: cada hilo se queda con las suyas.
            const copias = await Promise.all(fotos.map((f) => createImageBitmap(f)));
            return new Promise<Resultados[T]>((ok, mal) => {
              const id = siguiente++;
              pendientes.set(id, { ok, mal });
              enviar({ tipo: "procesar", id, fotos: copias }, copias);
            });
          },
          cerrar: () => caer(new Error("cerrado")),
        });
      } else {
        const p = pendientes.get(data.id);
        pendientes.delete(data.id);
        if (data.tipo === "hecho") p?.ok(data.resultado as Resultados[T]);
        else p?.mal(new Error(data.error));
      }
    };
    enviar({ tipo: "crear", tarea });
  });
}

async function enPagina(tarea: Tarea, avisar: Avisar): Promise<Motor<Tarea>> {
  if (tarea === "texto") {
    const lector = await (await import("./lector")).crearLector(avisar);
    return { procesar: (fotos) => lector.leer(fotos), cerrar: () => void lector.cerrar().catch(() => {}) };
  }
  const buscador = await (await import("./imagen")).crearBuscadorImagen(avisar);
  return { procesar: (fotos) => buscador.huellas(fotos), cerrar: () => void buscador.cerrar().catch(() => {}) };
}

export async function crearMotor<T extends Tarea>(tarea: T, avisar: Avisar): Promise<Motor<T>> {
  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    try {
      return await enHilo(tarea, avisar);
    } catch (e) {
      console.warn("escáner: sin hilo para", tarea, e);
    }
  }
  return (await enPagina(tarea, avisar)) as Motor<T>;
}
