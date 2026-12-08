"use client";

import { useRegistrarError } from "@/components/layout/use-registrar-error";

// Último recurso: falla el propio layout. Sin estilos globales ni diccionario, así
// que es una página mínima en los dos idiomas con estilos en línea.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useRegistrarError(error, "global");

  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "Canvas",
          color: "CanvasText",
          colorScheme: "light dark",
          padding: "1.5rem",
          textAlign: "center",
        }}
      >
        <title>wine-app</title>
        <main style={{ maxWidth: "32rem", display: "flex", flexDirection: "column", gap: "1rem", alignItems: "center" }}>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Algo ha fallado · Something went wrong</h1>
          <p style={{ margin: 0 }}>Prueba de nuevo en un momento. · Please try again in a moment.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ minHeight: "2.75rem", padding: "0 1.25rem", borderRadius: "0.5rem", border: "1px solid currentColor", background: "transparent", color: "inherit", font: "inherit", cursor: "pointer" }}
          >
            Reintentar · Try again
          </button>
        </main>
      </body>
    </html>
  );
}
