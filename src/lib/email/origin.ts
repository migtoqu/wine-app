import "server-only";
import { headers } from "next/headers";

// Origen de la app para los enlaces de los correos y del panel:
// NEXT_PUBLIC_SITE_URL (producción) o, si no está, el de la petición.
export async function appOrigin(): Promise<string> {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (site) return site;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
