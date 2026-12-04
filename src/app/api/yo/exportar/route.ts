import { getCurrentUser } from "@/lib/auth/server";
import { exportarMisDatos } from "@/lib/personal/export";

// GET /api/yo/exportar → descarga de todos los datos del usuario en JSON (RGPD).
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401, headers });
  try {
    const datos = await exportarMisDatos(user);
    const fecha = datos.exportado_en.slice(0, 10);
    return new Response(JSON.stringify(datos, null, 2), {
      headers: {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="wine-app-mis-datos-${fecha}.json"`,
      },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "export_failed" }, { status: 500, headers });
  }
}
