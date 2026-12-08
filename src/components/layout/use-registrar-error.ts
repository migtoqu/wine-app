"use client";

import { useEffect } from "react";
import { datosDeError, esErrorDeChunk, registrarErrorWeb } from "@/lib/errores";

/** Una recarga automática por ruta cada 5 minutos, para no entrar en bucle si el fallo sigue. */
const RECARGA_CHUNK = "recarga-chunk:";
const VENTANA_MS = 5 * 60_000;

/**
 * Guarda en errores_web el error que mostró una pantalla de error. Los que llegan
 * del servidor traen digest y ya los registró instrumentation.ts: solo se guardan
 * los del navegador.
 *
 * Si el error es de carga de un chunk (pestaña abierta antes de un despliegue), recarga la página
 * una vez en lugar de mostrar el error; solo se registra si vuelve a fallar tras recargar.
 */
export function useRegistrarError(error: unknown, tipo: string): void {
  useEffect(() => {
    const { mensaje, digest } = datosDeError(error);
    if (digest) return;
    if (esErrorDeChunk(error)) {
      const clave = RECARGA_CHUNK + window.location.pathname;
      const antes = Number(sessionStorage.getItem(clave) ?? 0);
      if (Date.now() - antes > VENTANA_MS) {
        sessionStorage.setItem(clave, String(Date.now()));
        window.location.reload();
        return;
      }
    }
    void registrarErrorWeb({ origen: "cliente", mensaje, tipo, ruta: window.location.pathname });
  }, [error, tipo]);
}
