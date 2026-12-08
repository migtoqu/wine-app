"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { CellarIcon, HomeIcon, MapIcon, ScanIcon, SearchIcon } from "@/components/catalog/icons";
import { localePath, type Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";

export type BottomNavLabels = {
  nav: string;
  home: string;
  search: string;
  scan: string;
  map: string;
  cava: string;
};

type Tab = { key: string; href: string; label: string; icon: typeof HomeIcon; match: (rest: string) => boolean };

// Barra de pestañas solo en móvil (en escritorio la cabecera ya lo tiene todo). Instalada como
// PWA es la navegación principal: las cinco tareas más frecuentes a un pulgar de distancia.
// Reserva su alto con --nav-offset (globals.css) para que el contenido y las barras fijas
// de los formularios queden por encima.
export function BottomNav({ lang, labels }: { lang: Locale; labels: BottomNavLabels }) {
  const pathname = usePathname();
  // Ruta sin el prefijo de idioma: "/es/buscar" → "/buscar".
  const rest = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";

  const tabs: Tab[] = [
    { key: "home", href: localePath(lang), label: labels.home, icon: HomeIcon, match: (r) => r === "/" },
    { key: "search", href: localePath(lang, "/buscar"), label: labels.search, icon: SearchIcon, match: (r) => r.startsWith("/buscar") },
    {
      key: "scan",
      href: `${localePath(lang, "/identificar")}?camara=1`,
      label: labels.scan,
      icon: ScanIcon,
      match: (r) => r.startsWith("/identificar"),
    },
    { key: "map", href: localePath(lang, "/mapa"), label: labels.map, icon: MapIcon, match: (r) => r.startsWith("/mapa") },
    { key: "cava", href: localePath(lang, "/yo/cava"), label: labels.cava, icon: CellarIcon, match: (r) => r.startsWith("/yo") },
  ];

  return (
    <nav
      aria-label={labels.nav}
      className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden print:hidden"
    >
      <ul className="grid h-15 grid-cols-5 pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(0.5rem,env(safe-area-inset-left))]">
        {tabs.map((tab) => {
          const active = tab.match(rest);
          const Icon = tab.icon;
          return (
            <li key={tab.key} className="flex min-w-0">
              <NextLink
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[0.6rem] font-medium tracking-[0.08em] uppercase transition-colors",
                  active ? "text-primary" : "text-muted hover:text-fg",
                )}
              >
                {/* Filete dorado sobre la pestaña activa. */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-1/4 top-0 h-px bg-gold transition-opacity duration-300",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                {/* Misma caja para todos los iconos: las etiquetas quedan alineadas. El escáner,
                    la acción más rápida de la app, va sobre burdeos. */}
                <span
                  className={cn(
                    "grid size-8 place-items-center",
                    tab.key === "scan" && "bg-cta text-cta-fg",
                  )}
                >
                  <Icon className={tab.key === "scan" ? "size-[1.15rem]" : "size-5 [stroke-width:1.5]"} />
                </span>
                {/* El espaciado de letras deja un hueco tras la última; el pl lo compensa para que
                    la etiqueta quede centrada bajo el icono. */}
                <span className="max-w-full truncate pl-[0.08em] whitespace-nowrap">{tab.label}</span>
              </NextLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
