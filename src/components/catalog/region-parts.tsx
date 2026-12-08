import NextLink from "next/link";
import { localePath, type Locale } from "@/i18n/config";
import { PARAM } from "@/lib/catalog/filters";

// Piezas comunes de las páginas de D.O. y de uva.

// Enlace al buscador con filtros fijos (?do=…&uva=…&tipo=…&ver=bodegas).
export function searchHref(
  lang: Locale,
  f: { denominacion?: string; variedad?: string; tipo?: string; bodegas?: boolean },
): string {
  const params = new URLSearchParams();
  if (f.bodegas) params.set(PARAM.ver, "bodegas");
  if (f.denominacion) params.set(PARAM.denominaciones, f.denominacion);
  if (f.variedad) params.set(PARAM.variedades, f.variedad);
  if (f.tipo) params.set(PARAM.tipos, f.tipo);
  return `${localePath(lang, "/buscar")}?${params.toString()}`;
}

// Enlace al mapa ya filtrado (?do=… o ?provincia=…), como el «Ver en el mapa» de mapa.wine.
export function mapHref(lang: Locale, f: { denominacion?: string; provincia?: string }): string {
  const params = new URLSearchParams();
  if (f.denominacion) params.set("do", f.denominacion);
  if (f.provincia) params.set("provincia", f.provincia);
  const q = params.toString();
  return `${localePath(lang, "/mapa")}${q ? `?${q}` : ""}`;
}

export const chipClass =
  "inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-sm hover:bg-surface-2";

// Lista de pastillas enlazadas con su recuento.
export function CountChips({
  items,
  label,
}: {
  label: string;
  items: { key: string; href: string; text: string; count: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold">{label}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((i) => (
          <li key={i.key}>
            <NextLink href={i.href} className={chipClass}>
              <span>{i.text}</span>
              <span className="tabular-nums text-muted">{i.count}</span>
            </NextLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Cifras grandes de cabecera (bodegas, vinos, premiados…).
export function Stats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3">
      {items.map((s) => (
        <div key={s.label} className="flex flex-col">
          <dt className="text-sm text-muted">{s.label}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
