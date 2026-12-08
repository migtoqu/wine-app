import type { Metadata } from "next";
import { AdminHeader, Flash } from "@/components/admin/parts";
import { Badge, Button } from "@/components/ui";
import { formatDate, formatNumber } from "@/i18n/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { resolverError } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { admin } = await getDictionary();
  return { title: admin.errores.title, robots: { index: false } };
}

const LIMITE = 200;

export default async function ErroresPage({ searchParams }: PageProps<"/[lang]/admin/errores">) {
  const lang = await getLocale();
  const { admin } = await getDictionary();
  const t = admin.errores;
  const sp = (await searchParams) as Record<string, string | undefined>;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("errores_web")
    .select("id, origen, ruta, tipo, mensaje, digest, veces, primero, ultimo")
    .order("ultimo", { ascending: false })
    .limit(LIMITE);
  if (error) throw new Error(error.message);
  const fecha = (d: string) => formatDate(lang, d, { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      <AdminHeader title={t.title}>
        <p className="max-w-prose text-muted">{t.intro}</p>
      </AdminHeader>
      <Flash ok={sp.ok} error={sp.error} messages={{ resuelto: t.resolved, todos: t.allResolved }} errors={admin.errors} />

      {data.length === 0 ? (
        <p className="text-muted">{t.empty}</p>
      ) : (
        <>
          <form action={resolverError} className="flex justify-end">
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="id" value="todos" />
            <Button type="submit" variant="secondary" size="sm">
              {t.resolveAll}
            </Button>
          </form>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {data.map((e) => (
              <li key={e.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="break-all text-sm font-medium">{e.ruta || "—"}</code>
                    <Badge tone={e.origen === "servidor" ? "warning" : "neutral"}>
                      {e.origen === "servidor" ? t.server : t.client}
                      {e.tipo ? ` · ${e.tipo}` : ""}
                    </Badge>
                    {e.veces > 1 && (
                      <Badge tone="neutral">
                        {formatNumber(lang, e.veces)} {t.times}
                      </Badge>
                    )}
                  </div>
                  <p className="break-words text-sm">{e.mensaje}</p>
                  <p className="text-sm text-muted">
                    {t.last}: {fecha(e.ultimo)}
                    {e.veces > 1 && ` · ${t.first}: ${fecha(e.primero)}`}
                    {e.digest && ` · digest ${e.digest}`}
                  </p>
                </div>
                <form action={resolverError}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={String(e.id)} />
                  <Button type="submit" variant="ghost" size="sm">
                    {t.resolve}
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
