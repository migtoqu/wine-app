"use client";

import { useEffect } from "react";
import { datosDeError, registrarErrorWeb } from "@/lib/errores";

/**
 * Guarda en errores_web el error que mostró una pantalla de error. Los que llegan
 * del servidor traen digest y ya los registró instrumentation.ts: solo se guardan
 * los del navegador.
 */
export function useRegistrarError(error: unknown, tipo: string): void {
  useEffect(() => {
    const { mensaje, digest } = datosDeError(error);
    if (digest) return;
    void registrarErrorWeb({ origen: "cliente", mensaje, tipo, ruta: window.location.pathname });
  }, [error, tipo]);
}
