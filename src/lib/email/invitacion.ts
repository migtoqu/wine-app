import { localePath, type Locale } from "@/i18n/config";
import { formatDate } from "@/i18n/format";

// Correo de invitación: qué es la app, qué tiene que hacer la persona invitada
// y el enlace de registro. Módulo puro (sin envío) para poder probarlo.

export type CorreoInvitacion = { subject: string; text: string; html: string };

type Datos = {
  lang: Locale;
  origin: string; // https://dominio-de-la-app, sin barra final
  email: string;
  caduca: Date | string | null;
};

// Enlace de registro con el email ya rellenado.
export function registroUrl(origin: string, lang: Locale, email: string): string {
  return `${origin}${localePath(lang, "/registro")}?${new URLSearchParams({ email })}`;
}

const COPY = {
  es: {
    subject: "Tienes una invitación para wine-app",
    hello: "¡Hola!",
    intro:
      "Te han invitado a wine-app, una web privada para descubrir vinos y bodegas de España: dónde comprarlos, a qué precio, enoturismo y premios. Puedes guardar los vinos que te gustan y llevar tu propia cava.",
    stepsTitle: "Para entrar, sigue estos pasos:",
    steps: (email: string) => [
      "Pulsa «Crear mi cuenta» para abrir el registro.",
      `Regístrate con este mismo email (${email}), elige una contraseña de al menos 8 caracteres y confirma que eres mayor de 18 años. El nombre es opcional.`,
      "Te llegará otro correo para confirmar tu email. Ábrelo, a ser posible en el mismo navegador, y ya estarás dentro.",
    ],
    button: "Crear mi cuenta",
    after: (appUrl: string) => `Después podrás entrar cuando quieras en ${appUrl} con tu email y tu contraseña.`,
    expires: (date: string) => `La invitación caduca el ${date}.`,
    noExpiry: "La invitación no caduca.",
    linkFallback: "Si el botón no funciona, copia este enlace en el navegador:",
    ignore: "Si no esperabas este correo, puedes ignorarlo.",
  },
  en: {
    subject: "You're invited to wine-app",
    hello: "Hi!",
    intro:
      "You've been invited to wine-app, a private site to discover Spanish wines and wineries: where to buy them, at what price, wine tourism and awards. You can save the wines you like and keep your own cellar.",
    stepsTitle: "To get in, follow these steps:",
    steps: (email: string) => [
      "Click “Create my account” to open the sign-up page.",
      `Sign up with this same email (${email}), choose a password of at least 8 characters and confirm you are over 18. Your name is optional.`,
      "You'll get another email to confirm your address. Open it, ideally in the same browser, and you're in.",
    ],
    button: "Create my account",
    after: (appUrl: string) => `After that you can sign in any time at ${appUrl} with your email and password.`,
    expires: (date: string) => `The invitation expires on ${date}.`,
    noExpiry: "The invitation does not expire.",
    linkFallback: "If the button doesn't work, paste this link into your browser:",
    ignore: "If you weren't expecting this email, you can ignore it.",
  },
} as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Colores del estilo Maison (burdeos y champán), con fuentes seguras en correo.
const BURDEOS = "#6b1d2a";
const TINTA = "#2a1d1f";
const CHAMPAN = "#f6efe2";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "Helvetica, Arial, sans-serif";

export function correoInvitacion({ lang, origin, email, caduca }: Datos): CorreoInvitacion {
  const t = COPY[lang];
  const url = registroUrl(origin, lang, email);
  const appUrl = `${origin}${localePath(lang, "/")}`;
  const caducidad = caduca ? t.expires(formatDate(lang, caduca, { dateStyle: "long" })) : t.noExpiry;
  const steps = t.steps(email);

  const text = [
    t.hello,
    "",
    t.intro,
    "",
    t.stepsTitle,
    ...steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    `${t.button}: ${url}`,
    "",
    t.after(appUrl),
    caducidad,
    "",
    t.ignore,
  ].join("\n");

  const p = `margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.6;color:${TINTA}`;
  const html = `<!doctype html>
<html lang="${lang}">
<body style="margin:0;padding:0;background:${CHAMPAN}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CHAMPAN}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-top:4px solid ${BURDEOS}">
<tr><td style="padding:32px 28px">
<p style="margin:0 0 24px;font-family:${SERIF};font-size:28px;color:${BURDEOS}">wine-app</p>
<p style="${p}">${escapeHtml(t.hello)}</p>
<p style="${p}">${escapeHtml(t.intro)}</p>
<p style="${p};font-weight:bold">${escapeHtml(t.stepsTitle)}</p>
<ol style="margin:0 0 24px;padding-left:20px;font-family:${SANS};font-size:15px;line-height:1.6;color:${TINTA}">
${steps.map((s) => `<li style="margin-bottom:8px">${escapeHtml(s)}</li>`).join("\n")}
</ol>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr>
<td style="background:${BURDEOS}"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 28px;font-family:${SANS};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none">${escapeHtml(t.button)}</a></td>
</tr></table>
<p style="${p}">${escapeHtml(t.after(appUrl))}<br>${escapeHtml(caducidad)}</p>
<p style="margin:0 0 4px;font-family:${SANS};font-size:13px;color:#6b5e60">${escapeHtml(t.linkFallback)}</p>
<p style="margin:0 0 24px;font-family:${SANS};font-size:13px;word-break:break-all"><a href="${escapeHtml(url)}" style="color:${BURDEOS}">${escapeHtml(url)}</a></p>
<p style="margin:0;font-family:${SANS};font-size:13px;color:#6b5e60">${escapeHtml(t.ignore)}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject: t.subject, text, html };
}
