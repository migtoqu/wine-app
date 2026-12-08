import NextLink from "next/link";
import { Suspense } from "react";
import { MapIcon, ScanIcon, SearchIcon } from "@/components/catalog/icons";
import { Skeleton } from "@/components/ui";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/es";
import { BackButton } from "./back-button";
import { Container } from "./container";
import { LanguageSwitcher } from "./language-switcher";
import { LogoMark } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

type Props = { lang: Locale; dict: Dictionary };

export function SiteHeader({ lang, dict }: Props) {
  const other: Locale = lang === "es" ? "en" : "es";

  return (
    <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] border-b border-border bg-bg/90 backdrop-blur-md supports-[backdrop-filter]:bg-bg/80">
      <Container className="flex h-16 items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2">
          <BackButton label={dict.common.back} />
          <NextLink
            href={localePath(lang)}
            aria-label={dict.common.homeLabel}
            className="flex items-center gap-2 text-primary"
          >
            <LogoMark />
            {/* Logotipo Maison: versalitas muy espaciadas. En móvil cabe porque buscar,
                escanear y mapa pasan a la barra inferior. */}
            <span className="font-display text-lg font-medium uppercase tracking-[0.3em] text-fg">
              Wine<span className="text-gold">·</span>App
            </span>
          </NextLink>
        </div>
        <div className="flex items-center gap-2">
          {/* Escáner de botellas: abre la cámara directamente (?camara=1). */}
          <NextLink
            href={`${localePath(lang, "/identificar")}?camara=1`}
            aria-label={dict.identificar.scanLabel}
            className="max-sm:hidden inline-flex h-10 min-w-10 items-center justify-center gap-2 border border-border px-3 text-[0.68rem] font-medium uppercase tracking-[0.18em] text-primary transition-colors hover:border-primary"
          >
            <ScanIcon className="size-[1.1rem] [stroke-width:1.6]" />
            <span aria-hidden className="hidden lg:inline text-fg">
              {dict.identificar.scanShort}
            </span>
          </NextLink>
          <NextLink
            href={localePath(lang, "/buscar")}
            aria-label={dict.search.label}
            className="max-sm:hidden inline-flex h-10 min-w-10 items-center justify-center gap-2 border border-border px-3 text-[0.68rem] font-medium uppercase tracking-[0.18em] text-fg transition-colors hover:border-primary"
          >
            <SearchIcon className="size-[1.1rem] [stroke-width:1.6]" />
            <span aria-hidden className="hidden sm:inline">
              {dict.search.nav}
            </span>
          </NextLink>
          <NextLink
            href={localePath(lang, "/mapa")}
            aria-label={dict.map.title}
            // En móvil, el mapa (como buscar y escanear) está en la barra inferior.
            className="max-sm:hidden inline-flex h-10 min-w-10 items-center justify-center gap-2 border border-border px-3 text-[0.68rem] font-medium uppercase tracking-[0.18em] text-fg transition-colors hover:border-primary"
          >
            <MapIcon className="size-[1.1rem] [stroke-width:1.6]" />
            <span aria-hidden className="hidden sm:inline">
              {dict.map.nav}
            </span>
          </NextLink>
          <LanguageSwitcher
            target={other}
            label={dict.language.switchTo}
            short={dict.language.short}
          />
          {/* En móvil no cabe junto al botón Atrás: el tema se cambia en Ajustes. */}
          <div className="max-sm:hidden">
            <ThemeToggle labels={dict.theme} />
          </div>
          {/* Hueco neutro mientras se lee la sesión: con «Entrar» de fallback parecía
              que la sesión se había perdido en cada carga. */}
          <Suspense fallback={<Skeleton className="size-10 rounded-full" />}>
            <UserMenu lang={lang} labels={dict.auth.menu} />
          </Suspense>
        </div>
      </Container>
    </header>
  );
}
