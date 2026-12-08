"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";

// Modo sin conexión (public/sw.js). Solo en producción: en desarrollo el service
// worker se pelearía con la recarga en caliente.

const CALENTADO = "sw-calentado";

/** Registra el service worker y, con sesión, le pide guardar el espacio personal (una vez por pestaña). */
export function ServiceWorker({ lang, conSesion }: { lang: Locale; conSesion: boolean }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelado = false;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        if (cancelado || !conSesion || !navigator.onLine || sessionStorage.getItem(CALENTADO) === lang) return;
        sessionStorage.setItem(CALENTADO, lang);
        reg.active?.postMessage({ tipo: "calentar", lang });
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [lang, conSesion]);
  return null;
}

/** Borra las páginas guardadas (al cerrar sesión: no deben quedar en un móvil compartido). */
export function olvidarPaginasGuardadas(): void {
  try {
    sessionStorage.removeItem(CALENTADO);
    navigator.serviceWorker?.controller?.postMessage({ tipo: "olvidar" });
    void caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n.startsWith("paginas-")).map((n) => caches.delete(n))));
  } catch {
    // Sin Cache API (navegador antiguo o modo privado): no hay nada que borrar.
  }
}

function suscribir(avisar: () => void) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

/** Aviso fijo mientras el dispositivo está sin red. */
export function AvisoSinConexion({ texto }: { texto: string }) {
  const sinRed = useSyncExternalStore(
    suscribir,
    () => !navigator.onLine,
    () => false,
  );
  if (!sinRed) return null;
  return (
    <div role="status" className="bg-primary px-4 py-2 text-center text-sm font-medium text-primary-fg">
      {texto}
    </div>
  );
}
