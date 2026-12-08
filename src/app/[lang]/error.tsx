"use client";

import NextLink from "next/link";
import { useParams } from "next/navigation";
import { Container } from "@/components/layout/container";
import { useRegistrarError } from "@/components/layout/use-registrar-error";
import { Button, buttonStyles, EmptyState } from "@/components/ui";

// Textos aquí y no en el diccionario: es un Client Component y no merece la pena
// mandar el diccionario entero al navegador para cuatro frases.
const TEXTOS = {
  es: {
    title: "Algo ha fallado",
    text: "No hemos podido mostrar esta página. Ya nos ha llegado el aviso; prueba de nuevo en un momento.",
    retry: "Reintentar",
    home: "Ir al inicio",
  },
  en: {
    title: "Something went wrong",
    text: "We couldn’t show this page. We’ve been notified; please try again in a moment.",
    retry: "Try again",
    home: "Go to home",
  },
} as const;

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useRegistrarError(error, "pantalla");
  const { lang } = useParams<{ lang: string }>();
  const t = lang === "en" ? TEXTOS.en : TEXTOS.es;

  return (
    <Container className="max-w-xl py-16">
      <EmptyState
        as="h1"
        title={t.title}
        description={t.text}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={() => retry()}>
              {t.retry}
            </Button>
            <NextLink href={`/${lang === "en" ? "en" : "es"}`} className={buttonStyles({ variant: "secondary" })}>
              {t.home}
            </NextLink>
          </div>
        }
      />
    </Container>
  );
}
