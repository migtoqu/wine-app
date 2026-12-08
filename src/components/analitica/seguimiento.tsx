"use client";

import { useEffect } from "react";
import { datosDeClic, type TipoMetrica } from "@/lib/analitica/metricas";
import { registrarClic } from "@/lib/analitica/registrar";

// Seguimiento de una ficha, sin tocar los enlaces ni el servidor (las fichas salen de caché):
//  · cuenta una visita por pestaña y ficha (recargar no suma);
//  · escucha los clics en enlaces con data-clic="<tipo>" data-clic-id="<uuid>" y los registra
//    con fetch keepalive, sin retrasar la navegación.
export function Seguimiento({ visita }: { visita: { tipo: TipoMetrica; id: string } }) {
  const { tipo, id } = visita;

  useEffect(() => {
    try {
      const clave = `visita:${tipo}:${id}`;
      if (sessionStorage.getItem(clave)) return;
      sessionStorage.setItem(clave, "1");
    } catch {
      // Sin sessionStorage: se cuenta igualmente.
    }
    registrarClic(tipo, id);
  }, [tipo, id]);

  useEffect(() => {
    const alClic = (e: MouseEvent) => {
      if (e.type === "auxclick" && e.button !== 1) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-clic]") : null;
      const datos = datosDeClic(a);
      if (datos) registrarClic(datos.tipo, datos.id);
    };
    document.addEventListener("click", alClic);
    document.addEventListener("auxclick", alClic);
    return () => {
      document.removeEventListener("click", alClic);
      document.removeEventListener("auxclick", alClic);
    };
  }, []);

  return null;
}
