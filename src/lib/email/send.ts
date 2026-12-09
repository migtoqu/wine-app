import "server-only";
import nodemailer from "nodemailer";

// Envío de correo por SMTP (gratuito: p. ej. Gmail con contraseña de
// aplicación, o el plan gratis de Brevo). Variables de entorno:
//   SMTP_HOST, SMTP_PORT (465 por defecto), SMTP_USER, SMTP_PASS
//   EMAIL_FROM (opcional; por defecto "wine-app <SMTP_USER>")
// Sin ellas no se envía nada y quien llama sigue sin correo.

type Mensaje = { to: string; subject: string; text: string; html: string };

function config() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  const port = Number(SMTP_PORT) || 465;
  return {
    transport: { host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } },
    from: EMAIL_FROM || `wine-app <${SMTP_USER}>`,
  };
}

export function emailConfigurado(): boolean {
  return config() !== null;
}

// true si el servidor SMTP aceptó el mensaje. Nunca lanza: un fallo de correo
// no debe deshacer lo que ya se guardó.
export async function enviarEmail(mensaje: Mensaje): Promise<boolean> {
  const c = config();
  if (!c) return false;
  try {
    const transporter = nodemailer.createTransport({
      ...c.transport,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transporter.sendMail({ from: c.from, ...mensaje });
    return true;
  } catch (error) {
    console.error("enviarEmail", error instanceof Error ? error.message : error);
    return false;
  }
}
