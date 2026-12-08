import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Service worker del modo sin conexión: siempre la última versión, para todo el sitio.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  cacheLife: {
    // Catálogo (fichas, opciones de filtro): los scrapers lo actualizan cada
    // semana. Se revalida a diario en segundo plano y nunca se sirve una
    // versión de más de una semana. Para refrescar al momento tras una carga:
    // revalidateTag("catalogo").
    catalogo: { stale: 300, revalidate: 86_400, expire: 604_800 },
  },
  experimental: {
    // Fotos de Mi cava: el navegador las reduce (≈1200 px) y el bucket admite
    // hasta 2 MB; se deja margen para el resto del formulario.
    serverActions: { bodySizeLimit: "3mb" },
  },
  turbopack: {
    // Escáner de botellas (ppu-paddle-ocr): en el navegador, la versión de
    // onnxruntime-web solo con WebAssembly. La de por defecto trae WebGPU y
    // descarga un núcleo del doble de tamaño (ver src/lib/identificar/lector.ts).
    resolveAlias: {
      "onnxruntime-web": { browser: "onnxruntime-web/wasm" },
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
