import type { Dictionary } from "@/i18n/dictionaries/es";
import type { Locale } from "@/i18n/config";
import { formatPrice } from "@/i18n/format";
import { FORMATO_POR_DEFECTO, mejorPrecioHoy, urlOferta } from "@/lib/catalog/prices";
import type { Oferta } from "@/lib/catalog/types";
import { buttonStyles } from "@/components/ui";

// «Mejor precio hoy» en la cabecera de la ficha del vino: la oferta disponible más barata,
// cuántas tiendas lo venden y el ahorro frente a la más cara, con el enlace directo a la
// tienda y un salto al comparador completo («Dónde comprar»). Sin ofertas disponibles, nada.
export function BestPriceToday({ lang, dict, ofertas }: { lang: Locale; dict: Dictionary; ofertas: Oferta[] }) {
  const mejor = mejorPrecioHoy(ofertas);
  if (!mejor) return null;
  const labels = dict.catalog.prices;
  const { oferta, formato, tiendas, ahorro } = mejor;

  return (
    <section
      aria-labelledby="best-price-heading"
      className="flex flex-col gap-4 border-y border-gold/60 py-4 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="flex flex-col gap-1">
        <h2 id="best-price-heading" className="eyebrow text-primary">
          {labels.bestToday}
          {formato !== FORMATO_POR_DEFECTO && ` · ${labels.formatLabel(formato)}`}
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-4xl font-semibold tabular-nums">{formatPrice(lang, oferta.precio)}</span>
          <span className="text-muted">{labels.atShop(oferta.tienda.nombre)}</span>
        </p>
        <p className="text-sm text-muted">
          {labels.shopsSelling(tiendas)}
          {ahorro && ` · ${labels.savings(formatPrice(lang, ahorro.euros), ahorro.porcentaje)}`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href={urlOferta(oferta)}
          data-clic="tienda"
          data-clic-id={oferta.id}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={labels.buyAtLabel(oferta.tienda.nombre)}
          className={buttonStyles({ variant: "primary", size: "md" })}
        >
          {labels.buyAt(oferta.tienda.nombre)}
        </a>
        <a href="#buy-heading" className={buttonStyles({ variant: "secondary", size: "md" })}>
          {labels.compareShops(tiendas)}
        </a>
      </div>
    </section>
  );
}
