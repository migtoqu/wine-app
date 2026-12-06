import type { Metadata } from "next";
import { Suspense } from "react";
import { BottleScanner } from "@/components/identificar/bottle-scanner";
import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/auth/server";

// Reconocimiento de botellas: foto de la etiqueta → OCR en el navegador →
// vinos del catálogo que encajan. Exige sesión (la búsqueda es solo para
// usuarios autenticados).
export async function generateMetadata(): Promise<Metadata> {
  const { identificar } = await getDictionary();
  return { title: identificar.pageTitle, robots: { index: false } };
}

export default function IdentificarPage() {
  return (
    <Container className="flex flex-col gap-6 py-8 sm:py-12">
      <Suspense fallback={<Skeleton className="h-64 w-full max-w-2xl" />}>
        <Identificar />
      </Suspense>
    </Container>
  );
}

async function Identificar() {
  const [lang, dict] = await Promise.all([getLocale(), getDictionary()]);
  await requireUser({ lang, next: localePath(lang, "/identificar") });
  const t = dict.identificar;
  return (
    <>
      <header className="flex max-w-prose flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t.title}</h1>
        <p className="text-muted">{t.intro}</p>
      </header>
      <BottleScanner lang={lang} labels={{ ...t, wineTypes: dict.catalog.wineTypes }} />
    </>
  );
}
