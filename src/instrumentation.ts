import type { Instrumentation } from "next";
import { datosDeError, registrarErrorWeb } from "@/lib/errores";

// Errores de servidor (Server Components, Route Handlers, Server Actions y proxy):
// se guardan en errores_web y se revisan en /admin/errores y en la issue diaria.
// Se usa la ruta del fichero (/[lang]/vino/[slug]), no la URL: agrupa mejor y no
// lleva datos de nadie.
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
  const { mensaje, digest } = datosDeError(err);
  await registrarErrorWeb({
    origen: "servidor",
    mensaje,
    digest,
    ruta: context.routePath,
    tipo: context.routeType,
  });
};
