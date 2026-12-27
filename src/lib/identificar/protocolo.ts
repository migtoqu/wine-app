// Mensajes entre la página y los hilos del escáner (trabajador.ts). Cada hilo
// hace una sola cosa: «texto» lee la etiqueta e «imagen» calcula las huellas.

export type Tarea = "texto" | "imagen";

export type Resultados = {
  // Todo lo leído, una lectura detrás de otra.
  texto: string;
  // Una huella por encuadre de la foto.
  imagen: number[][];
};

export type Peticion =
  | { tipo: "crear"; tarea: Tarea }
  | { tipo: "procesar"; id: number; fotos: ImageBitmap[] };

export type Respuesta =
  | { tipo: "progreso"; p: number }
  | { tipo: "listo" }
  | { tipo: "sin-modelo"; error: string }
  | { tipo: "hecho"; id: number; resultado: string | number[][] }
  | { tipo: "fallo"; id: number; error: string };
