import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import { Suspense } from "react";
import { SearchCombobox } from "@/components/catalog/search-combobox";
import { searchComboboxLabels } from "@/components/catalog/search-labels";
import { Container } from "@/components/layout/container";
import { buttonStyles, Skeleton } from "@/components/ui";
import { localePath, locales } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth/server";
// Foto de ambiente generada en local (local-ai-studio), sin derechos de terceros.
import heroPhoto from "../../../public/img/cava-barricas.jpg";

export function generateMetadata(): Metadata {
  return { alternates: { languages: Object.fromEntries(locales.map((l) => [l, localePath(l)])) } };
}

export default async function Home() {
  const lang = await getLocale();
  const dict = await getDictionary();
  const { landing } = dict;

  return (
    <div className="flex flex-col">
      {/* Portada Maison: la cava a sangre, con un velo que funde la foto con el fondo de la página. */}
      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-border">
        <Image
          src={heroPhoto}
          alt=""
          fill
          priority
          sizes="100vw"
          placeholder="blur"
          className="maison-photo -z-10 object-cover"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(20_16_14/0.5)_0%,rgb(20_16_14/0.72)_45%,rgb(20_16_14/0.9)_100%)]"
        />
        <Container className="flex min-h-[34rem] flex-col items-center justify-end gap-6 pt-20 pb-14 text-center sm:min-h-[40rem] sm:pb-20">
          <p className="eyebrow maison-rise text-[#d8c39a]">{landing.eyebrow}</p>
          <h1
            id="hero-title"
            className="maison-rise max-w-3xl text-display text-[#f3ece1] [--i:1]"
          >
            {landing.title}
          </h1>
          <p className="maison-rise max-w-xl text-lg font-light text-[#e4d9c8] [--i:2] sm:text-xl">
            {landing.subtitle}
          </p>
          <div className="maison-rise w-full max-w-2xl text-left [--i:3]">
            <SearchCombobox
              lang={lang}
              labels={searchComboboxLabels(dict)}
              size="lg"
              scan={{ href: `${localePath(lang, "/identificar")}?camara=1`, label: dict.identificar.scanLabel }}
            />
          </div>
          {/* Botones según la sesión. La PWA abre en «/»: con sesión no debe pedir
              entrar otra vez. El hueco neutro evita el parpadeo de «Iniciar sesión». */}
          <div className="maison-rise flex w-full justify-center [--i:4]">
            <Suspense fallback={<Skeleton className="h-12 w-full max-w-md" />}>
              <HeroActions />
            </Suspense>
          </div>
        </Container>
      </section>

      {/* Tutorial en vídeo (video/tutorial/), visible sin sesión. preload="none": no se descarga
          hasta que se pulsa; el póster reserva el hueco. Los subtítulos ya van en la imagen: la
          pista VTT queda disponible pero apagada para no duplicarlos. */}
      <section aria-labelledby="video-title" className="border-b border-border bg-surface">
        <Container className="grid items-center gap-10 py-16 sm:py-24 md:grid-cols-[1fr_auto] md:gap-16">
          <div className="flex max-w-xl flex-col gap-5">
            <p className="eyebrow text-primary">{landing.video.eyebrow}</p>
            <h2 id="video-title" className="text-4xl sm:text-5xl">
              {landing.video.title}
            </h2>
            <span aria-hidden className="h-px w-16 bg-gold" />
            <p className="text-lg leading-relaxed text-muted">{landing.video.text}</p>
            <p className="text-sm text-muted">{landing.video.note}</p>
          </div>
          <video
            controls
            playsInline
            preload="none"
            poster="/video/tutorial.jpg"
            width={720}
            height={1280}
            aria-label={landing.video.label}
            className="mx-auto aspect-[9/16] w-full max-w-[22rem] border border-border bg-[#14100e] shadow-[0_24px_60px_rgb(20_16_14/0.25)]"
          >
            <source src="/video/tutorial.mp4" type="video/mp4" />
            <track kind="subtitles" src="/video/tutorial.vtt" srcLang="es" label={landing.video.captions} />
          </video>
        </Container>
      </section>

      <Container className="flex flex-col gap-10 py-16 sm:py-24">
        <div className="flex flex-col items-center gap-4 text-center">
          <span aria-hidden className="h-px w-16 bg-gold" />
          <h2 id="features-title" className="text-4xl sm:text-5xl">
            {landing.featuresTitle}
          </h2>
        </div>
        <ol aria-labelledby="features-title" className="grid border-t border-border sm:grid-cols-3">
          {landing.features.map((feature, index) => (
            <li
              key={feature.title}
              className="flex flex-col gap-3 border-b border-border py-8 sm:border-b-0 sm:px-8 sm:not-first:border-l sm:first:pl-0 sm:last:pr-0"
            >
              <span className="font-display text-3xl text-gold italic" aria-hidden>
                {ROMAN[index]}
              </span>
              <p className="eyebrow text-primary">{feature.badge}</p>
              <h3 className="text-3xl">{feature.title}</h3>
              <p className="leading-relaxed text-muted">{feature.text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </div>
  );
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

async function HeroActions() {
  const [lang, { landing }, user] = await Promise.all([getLocale(), getDictionary(), getCurrentUser()]);
  const [primary, secondary] = user
    ? [
        { href: localePath(lang, "/yo"), label: landing.ctaSpace },
        { href: localePath(lang, "/buscar"), label: landing.ctaExplore },
      ]
    : [
        { href: localePath(lang, "/login"), label: landing.ctaLogin },
        { href: localePath(lang, "/registro"), label: landing.ctaInvite },
      ];
  return (
    <div className="flex w-full max-w-md flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
      <NextLink href={primary.href} className={buttonStyles({ size: "lg" })}>
        {primary.label}
      </NextLink>
      {/* Sobre la foto (siempre oscura) el secundario va en champán fijo, no en el color del tema. */}
      <NextLink
        href={secondary.href}
        className="inline-flex h-12 items-center justify-center gap-2 border border-[#d8c39a] px-7 text-[0.8rem] font-medium tracking-[0.18em] text-[#d8c39a] uppercase transition-colors duration-200 hover:bg-[#d8c39a]/10"
      >
        {secondary.label}
      </NextLink>
    </div>
  );
}
