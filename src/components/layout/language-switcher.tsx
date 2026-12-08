"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { LOCALE_COOKIE, switchLocalePath, type Locale } from "@/i18n/config";
import { setClientCookie } from "@/lib/preferences";

type Props = {
  target: Locale;
  label: string;
  short: string;
};

// Enlace a la misma página en el otro idioma; recuerda la elección para próximas visitas a "/".
export function LanguageSwitcher({ target, label, short }: Props) {
  const pathname = usePathname();

  return (
    <NextLink
      href={switchLocalePath(pathname, target)}
      hrefLang={target}
      lang={target}
      onClick={() => setClientCookie(LOCALE_COOKIE, target)}
      // La etiqueta va en aria-label y title, no en un span oculto: los lectores de texto
      // (vista previa de enlaces, modo lectura) pegaban «EN» y «Read in English».
      aria-label={label}
      title={label}
      className="grid h-10 min-w-10 place-items-center border border-border px-3 text-[0.68rem] font-medium uppercase tracking-[0.18em] text-fg transition-colors hover:border-primary"
    >
      <span aria-hidden>{short}</span>
    </NextLink>
  );
}
