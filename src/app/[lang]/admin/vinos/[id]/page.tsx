import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntityForm } from "@/components/admin/entity-form";
import { formLabels } from "@/components/admin/labels";
import { AdminHeader, AdminList, DeletePanel, Flash, NewButton, Section } from "@/components/admin/parts";
import { Badge, Button, Link } from "@/components/ui";
import { localePath } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/server";
import { param } from "@/lib/admin/list";
import { adminPath } from "@/lib/admin/paths";
import { isUuid } from "@/lib/admin/validation";
import { createClient } from "@/lib/supabase/server";
import { borrarVino, guardarVino, ocultarPremio, ocultarResena } from "../actions";
import { vinoFields } from "../fields";
import { vinoOptions } from "../options";

// Placeholder para que haya shell estático (como en /bodega/[slug]); el resto
// de ids se renderizan a demanda dentro del <Suspense> del layout.
export function generateStaticParams() {
  return [{ id: "__placeholder__" }];
}

export async function generateMetadata(): Promise<Metadata> {
  const { admin } = await getDictionary();
  return { title: admin.vinos.title, robots: { index: false } };
}

export default async function VinoPage({ params, searchParams }: PageProps<"/[lang]/admin/vinos/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const lang = await getLocale();
  const dict = await getDictionary();
  const { admin, catalog } = dict;
  const sp = await searchParams;

  const supabase = await createClient();
  const [{ data: row, error }, anadas, imagenes, opciones, premios, resenas] = await Promise.all([
    supabase.from("vinos").select("*, bodegas(nombre)").eq("id", id).maybeSingle(),
    supabase.from("anadas").select("id, anio, grado").eq("vino_id", id).order("anio", { ascending: false, nullsFirst: false }),
    supabase.from("imagenes").select("id", { count: "exact", head: true }).eq("vino_id", id),
    vinoOptions(supabase),
    // El admin ve también los ocultos (RLS «admin lee»).
    supabase
      .from("premios")
      .select("id, anio, edicion, medalla, puntos, distincion, oculto_admin, certamen:certamenes!inner(nombre, orden)")
      .eq("vino_id", id)
      .order("edicion", { ascending: false, nullsFirst: true }),
    supabase
      .from("resenas_externas")
      .select("id, medio, autor, nombre_leido, anio, puntos, escala_max, url, fecha, oculto_admin")
      .eq("vino_id", id)
      .order("fecha", { ascending: false, nullsFirst: false }),
  ]);
  if (error || anadas.error || premios.error || resenas.error) {
    throw new Error((error ?? anadas.error ?? premios.error ?? resenas.error)!.message);
  }
  if (!row) notFound();
  const anadaIds = anadas.data.map((a) => a.id);
  const imagenesAnadas = anadaIds.length
    ? (await supabase.from("imagenes").select("id", { count: "exact", head: true }).in("anada_id", anadaIds)).count
    : 0;

  return (
    <>
      <AdminHeader
        title={row.nombre}
        back={{ href: adminPath(lang, `/bodegas/${row.bodega_id}`), label: row.bodegas?.nombre ?? admin.bodegas.title }}
      >
        <p className="text-sm">
          <Link href={localePath(lang, `/vino/${row.slug}`)}>{admin.common.viewPublic}</Link>
        </p>
        <p className="max-w-prose text-sm text-muted">{admin.common.scraperNote}</p>
      </AdminHeader>
      <Flash
        ok={param(sp, "ok")}
        error={param(sp, "error")}
        messages={{
          creado: admin.common.created,
          anadaBorrada: admin.common.deleted,
          premioOculto: admin.vinos.premioOcultado,
          premioVisible: admin.vinos.premioMostrado,
          resenaOculta: admin.vinos.resenaOcultada,
          resenaVisible: admin.vinos.resenaMostrada,
        }}
        errors={admin.errors}
      />
      <EntityForm action={guardarVino} hidden={{ lang, id }} labels={formLabels(dict)} fields={vinoFields(dict, opciones, row)} />

      <Section title={admin.vinos.anadas}>
        <div>
          <NewButton href={adminPath(lang, `/vinos/${id}/anadas/nueva`)} label={admin.vinos.nuevaAnada} />
        </div>
        <AdminList
          empty={admin.vinos.sinAnadas}
          items={anadas.data.map((a) => ({
            id: a.id,
            href: adminPath(lang, `/anadas/${a.id}`),
            title: a.anio === null ? admin.anadas.sinAnada : String(a.anio),
            meta: a.grado === null ? undefined : `${a.grado} % vol.`,
          }))}
        />
      </Section>

      <Section title={admin.vinos.premios}>
        <p className="max-w-prose text-sm text-muted">{admin.vinos.premiosIntro}</p>
        {premios.data.length === 0 ? (
          <p className="text-muted">{admin.vinos.sinPremios}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
            {premios.data.map((p) => {
              const detalle = [
                p.medalla ? catalog.awards.medals[p.medalla] : null,
                p.puntos === null ? null : catalog.awards.points(String(Number(p.puntos))),
                p.distincion && !p.medalla ? p.distincion : null,
                p.anio === null ? catalog.awards.noVintage : catalog.awards.vintage(p.anio),
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">
                      {p.certamen.nombre}
                      {p.edicion !== null && <span className="text-muted"> {p.edicion}</span>}
                    </span>
                    <span className="text-sm text-muted">{detalle}</span>
                  </span>
                  {p.oculto_admin && <Badge tone="warning">{admin.vinos.premioOculto}</Badge>}
                  <form action={ocultarPremio}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={id} />
                    <input type="hidden" name="premio" value={p.id} />
                    <input type="hidden" name="ocultar" value={p.oculto_admin ? "0" : "1"} />
                    <Button type="submit" size="sm" variant={p.oculto_admin ? "secondary" : "ghost"}>
                      {p.oculto_admin ? admin.vinos.mostrarPremio : admin.vinos.ocultarPremio}
                    </Button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title={admin.vinos.resenas}>
        <p className="max-w-prose text-sm text-muted">{admin.vinos.resenasIntro}</p>
        {resenas.data.length === 0 ? (
          <p className="text-muted">{admin.vinos.sinResenas}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
            {resenas.data.map((r) => {
              const detalle = [
                r.puntos === null ? null : `${Number(r.puntos)}/${r.escala_max ?? 100}`,
                r.anio === null ? catalog.reviews.noVintage : catalog.reviews.vintage(r.anio),
                r.fecha,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                        {r.medio}
                        {r.autor && <span className="text-muted"> · {r.autor}</span>}
                      </a>
                    </span>
                    {/* Cómo lo nombra el medio: sirve para ver si se emparejó con el vino correcto. */}
                    <span className="text-sm">{r.nombre_leido}</span>
                    <span className="text-sm text-muted">{detalle}</span>
                  </span>
                  {r.oculto_admin && <Badge tone="warning">{admin.vinos.premioOculto}</Badge>}
                  <form action={ocultarResena}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={id} />
                    <input type="hidden" name="resena" value={r.id} />
                    <input type="hidden" name="ocultar" value={r.oculto_admin ? "0" : "1"} />
                    <Button type="submit" size="sm" variant={r.oculto_admin ? "secondary" : "ghost"}>
                      {r.oculto_admin ? admin.vinos.mostrarPremio : admin.vinos.ocultarPremio}
                    </Button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <DeletePanel
        action={borrarVino}
        hidden={{ lang, id }}
        labels={admin.delete}
        blocked={[]}
        cascade={[
          { label: admin.vinos.cascade.anadas, count: anadas.data.length },
          { label: admin.vinos.cascade.imagenes, count: (imagenes.count ?? 0) + (imagenesAnadas ?? 0) },
        ]}
      />
    </>
  );
}
