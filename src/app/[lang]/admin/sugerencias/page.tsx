import type { Metadata } from "next";
import NextLink from "next/link";
import { AdminHeader, Flash } from "@/components/admin/parts";
import { Badge, Button, Link, type BadgeTone } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { formatDate } from "@/i18n/format";
import { getDictionary, getLocale } from "@/i18n/server";
import { cn } from "@/lib/cn";
import {
  ESTADOS_SUGERENCIA,
  isEstadoSugerencia,
  SUGERENCIA_RESPUESTA_MAX,
  type EstadoSugerencia,
} from "@/lib/personal/sugerencias";
import { createClient } from "@/lib/supabase/server";
import { borrarSugerencia, moderarSugerencia } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { admin } = await getDictionary();
  return { title: admin.sugerencias.title, robots: { index: false } };
}

const TONO: Record<EstadoSugerencia, BadgeTone> = {
  pendiente: "primary",
  aceptada: "success",
  rechazada: "warning",
};

export default async function SugerenciasAdminPage({ searchParams }: PageProps<"/[lang]/admin/sugerencias">) {
  const lang = await getLocale();
  const dict = await getDictionary();
  const { admin } = dict;
  const t = admin.sugerencias;
  const campos = dict.sugerencias.campos;
  const params = (await searchParams) as { estado?: string; ok?: string; error?: string };
  const estado: EstadoSugerencia = isEstadoSugerencia(params.estado) ? params.estado : "pendiente";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sugerencias")
    .select(
      `id, usuario_id, tipo, campo, nombre, bodega_nombre, url, texto, estado, respuesta, created_at,
       vino:vinos(id, slug, nombre, bodega:bodegas(nombre)), bodega:bodegas(id, slug, nombre)`,
    )
    .eq("estado", estado)
    .order("created_at", { ascending: estado === "pendiente" })
    .limit(300);
  if (error) throw new Error(error.message);
  const ids = [...new Set(data.map((s) => s.usuario_id))];
  const { data: perfiles } = ids.length
    ? await supabase.from("perfiles").select("id, nombre").in("id", ids)
    : { data: [] };
  const nombres = new Map((perfiles ?? []).map((p) => [p.id, p.nombre]));
  const hrefEstado = (e: EstadoSugerencia) =>
    `${localePath(lang, "/admin/sugerencias")}${e === "pendiente" ? "" : `?estado=${e}`}`;
  const buscar = (q: string) => `${localePath(lang, "/buscar")}?${new URLSearchParams({ q })}`;

  return (
    <>
      <AdminHeader title={t.title}>
        <p className="max-w-prose text-muted">{t.intro}</p>
      </AdminHeader>
      <Flash
        ok={params.ok}
        error={params.error}
        messages={{ guardada: t.saved, borrada: t.deleted }}
        errors={admin.errors}
      />
      <nav aria-label={t.filters}>
        <ul className="flex flex-wrap gap-2">
          {ESTADOS_SUGERENCIA.map((e) => (
            <li key={e}>
              <NextLink
                href={hrefEstado(e)}
                aria-current={e === estado ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium",
                  e === estado
                    ? "border-primary bg-primary text-primary-fg"
                    : "border-border-strong bg-surface hover:bg-surface-2",
                )}
              >
                {t.estado[e]}
              </NextLink>
            </li>
          ))}
        </ul>
      </nav>

      {data.length === 0 ? (
        <p className="text-muted">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {data.map((s) => {
            const tipo = s.tipo as keyof typeof t.tipos;
            const titulo = s.vino?.nombre ?? s.bodega?.nombre ?? s.nombre ?? "";
            const sub = s.vino?.bodega?.nombre ?? s.bodega_nombre;
            return (
              <li key={s.id} className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONO[s.estado as EstadoSugerencia]}>{t.tipos[tipo]}</Badge>
                  {s.campo && <Badge>{campos[s.campo as keyof typeof campos]}</Badge>}
                  <span className="text-sm text-muted">
                    {t.from(nombres.get(s.usuario_id) ?? t.anonymous, formatDate(lang, s.created_at, { dateStyle: "medium" }))}
                  </span>
                </div>
                <div>
                  <p className="text-lg font-semibold">{titulo}</p>
                  {sub && <p className="text-sm text-muted">{sub}</p>}
                </div>
                <p className="max-w-prose whitespace-pre-line">{s.texto}</p>
                {s.url && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="break-all text-sm underline decoration-1 underline-offset-4"
                  >
                    {s.url}
                  </a>
                )}
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {s.vino && (
                    <>
                      <Link href={localePath(lang, `/vino/${s.vino.slug}`)}>{t.viewPage}</Link>
                      <Link href={localePath(lang, `/admin/vinos/${s.vino.id}`)}>{t.editPage}</Link>
                    </>
                  )}
                  {s.bodega && (
                    <>
                      <Link href={localePath(lang, `/bodega/${s.bodega.slug}`)}>{t.viewPage}</Link>
                      <Link href={localePath(lang, `/admin/bodegas/${s.bodega.id}`)}>{t.editPage}</Link>
                    </>
                  )}
                  {!s.vino && !s.bodega && s.nombre && <Link href={buscar(s.nombre)}>{t.searchCatalog}</Link>}
                </p>

                <form action={moderarSugerencia} className="flex flex-col gap-2">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="volver" value={estado} />
                  <label htmlFor={`respuesta-${s.id}`} className="text-sm font-medium">
                    {estado === "pendiente" ? t.reply : t.previousReply}
                  </label>
                  <textarea
                    id={`respuesta-${s.id}`}
                    name="respuesta"
                    rows={2}
                    maxLength={SUGERENCIA_RESPUESTA_MAX}
                    defaultValue={s.respuesta ?? ""}
                    className="w-full resize-y rounded-control border border-border-strong bg-surface px-3 py-2 text-base text-fg"
                  />
                  <div className="flex flex-wrap gap-2">
                    {estado !== "aceptada" && (
                      <Button type="submit" name="estado" value="aceptada" size="sm">
                        {t.accept}
                      </Button>
                    )}
                    {estado !== "rechazada" && (
                      <Button type="submit" name="estado" value="rechazada" size="sm" variant="secondary">
                        {t.decline}
                      </Button>
                    )}
                    {estado !== "pendiente" && (
                      <Button type="submit" name="estado" value="pendiente" size="sm" variant="ghost">
                        {t.reopen}
                      </Button>
                    )}
                  </div>
                </form>
                <form action={borrarSugerencia} className="self-end">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="volver" value={estado} />
                  <Button type="submit" size="sm" variant="ghost">
                    {t.delete}
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
