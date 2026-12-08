import { esBot, type TipoMetrica } from "./metricas";

// Registro de clics y visitas desde el navegador, solo en producción (como errores.ts).
// Se envía únicamente el tipo y el id de la entidad: ni usuario, ni IP, ni referer. Nunca
// lanza ni añade latencia: fetch con keepalive y sin esperar.

export function registrarClic(tipo: TipoMetrica, id: string): void {
  if (process.env.NODE_ENV !== "production") return;
  if (typeof navigator === "undefined" || esBot(navigator.userAgent, navigator.webdriver)) return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return;
  try {
    void fetch(`${url}/rest/v1/rpc/registrar_clic`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_tipo: tipo, p_id: id }),
      keepalive: true,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    }).catch(() => {});
  } catch {
    // Sin red: ese clic no se cuenta.
  }
}
