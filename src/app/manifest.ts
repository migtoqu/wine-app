import type { MetadataRoute } from "next";
import { defaultLocale } from "@/i18n/config";

// Manifest de la PWA (/manifest.webmanifest). El modo sin conexión va en public/sw.js.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "wine-app",
    short_name: "wine-app",
    description: "Dónde comprar el vino de España al mejor precio, sus premios y qué bodega visitar",
    // "/" para que el proxy redirija al idioma guardado o al del navegador.
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: defaultLocale,
    background_color: "#14100e",
    theme_color: "#14100e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
