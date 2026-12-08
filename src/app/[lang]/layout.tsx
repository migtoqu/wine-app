import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { AgeGate } from "@/components/layout/age-gate";
import { BottomNav } from "@/components/layout/bottom-nav";
import { AvisoSinConexion } from "@/components/layout/offline";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SkipLink } from "@/components/layout/skip-link";
import { ThemeScript } from "@/components/layout/theme-script";
import { localePath, locales } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import "../globals.css";

// Estilo Maison: Jost (variable) para la interfaz y Cormorant Garamond para los titulares.
const jost = Jost({ variable: "--font-jost", subsets: ["latin"] });
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

const APP_ID = "app";

function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    title: { default: dict.meta.title, template: `%s · ${dict.meta.title}` },
    description: dict.meta.description,
    applicationName: "wine-app",
    appleWebApp: { title: "wine-app", statusBarStyle: "default" },
    // Fase privada: que no se indexe hasta la apertura pública.
    robots: { index: false, follow: false },
    // Base de las URLs absolutas (hreflang, Open Graph). Los alternates de idioma van
    // en cada página: puestos aquí, todas apuntarían a la portada.
    metadataBase: new URL(siteUrl()),
  };
}

export const viewport: Viewport = {
  // Sin «cover», iOS da env(safe-area-inset-*) = 0 y la barra inferior se pega al borde
  // redondeado de la pantalla, que recorta las pestañas de los extremos.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3ec" },
    { media: "(prefers-color-scheme: dark)", color: "#14100e" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const lang = await getLocale();
  const dict = await getDictionary();

  return (
    <html
      lang={lang}
      className={`${jost.variable} ${cormorant.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full">
        <AgeGate
          labels={dict.ageGate}
          cookiesHref={localePath(lang, "/legal/cookies")}
          appId={APP_ID}
        />
        <div id={APP_ID} className="flex min-h-dvh flex-col">
          <SkipLink label={dict.common.skipToContent} />
          <AvisoSinConexion texto={dict.offline.banner} />
          <SiteHeader lang={lang} dict={dict} />
          <main id="main" className="flex flex-1 flex-col">
            {children}
          </main>
          <SiteFooter lang={lang} dict={dict} />
          <BottomNav
            lang={lang}
            labels={{
              nav: dict.common.mainNav,
              home: dict.common.home,
              search: dict.search.nav,
              scan: dict.identificar.scanShort,
              map: dict.map.nav,
              cava: dict.auth.menu.cavaShort,
            }}
          />
        </div>
      </body>
    </html>
  );
}
