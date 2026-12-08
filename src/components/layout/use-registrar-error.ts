"use client";

import { useEffect } from "react";
import { datosDeError, registrarErrorWeb } from "@/lib/errores";

const CLAVE_RECARGA = "wine-app:recarga-chunk";

// Tras un despliegue, una pestaña abierta pide trozos de JS que ya no existen
// (ChunkLoadError). Recargar trae la versión nueva; se hace una sola vez por minuto
// para no entrar en un bucle si el fallo es otro.
export function esErrorDeChunk(mensaje: string): boolean {
  return /ChunkLoadError|Loading chunk [\w-]+ failed|Failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    mensaje,
  );
}

function recargarSiChunk(mensaje: string): boolean {
  if (!esErrorDeChunk(mensaje)) return false;
  try {
    const ultima = Number(window.sessionStorage.getItem(CLAVE_RECARGA) ?? 0);
    if (Date.now() - ultima < 60_000) return false;
    window.sessionStorage.setItem(CLAVE_RECARGA, String(Date.now()));
  } catch {
    // Sin sessionStorage (modo privado estricto): mejor no arriesgar un bucle.
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Guarda en errores_web el error que mostró una pantalla de error. Los que llegan
 * del servidor traen digest y ya los registró instrumentation.ts: solo se guardan
 * los del navegador. Si es un ChunkLoadError tras un despliegue, recarga la página.
 */
export function useRegistrarError(error: unknown, tipo: string): void {
  useEffect(() => {
    const { mensaje, digest } = datosDeError(error);
    if (digest) return;
    if (recargarSiChunk(mensaje)) return;
    void registrarErrorWeb({ origen: "cliente", mensaje, tipo, ruta: window.location.pathname });
  }, [error, tipo]);
}
