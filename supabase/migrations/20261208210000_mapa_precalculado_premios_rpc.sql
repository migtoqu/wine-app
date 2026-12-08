-- Errores registrados en errores_web el 2026-12-08:
--   1. «mapa_bodegas: canceling statement due to statement timeout». La función calcula
--      todo (sedes, D.O., tipos, precios, enoturismo) en cada llamada, y el mapa la pide
--      por páginas: con la caché fría pasa de los 3 s que tiene anon.
--   2. «getPremiosBodega(...): statement timeout». PostgREST filtra por vino.bodega.slug
--      con un lateral sobre los ~18.600 premios; con la caché fría tarda 2–3 s.
--
-- (1) El cálculo pasa a una vista materializada que pg_cron refresca cada 15 minutos
--     (concurrently: las lecturas no se bloquean). mapa_bodegas() mantiene nombre y
--     columnas y lee de ella, así que el código no cambia.
-- (2) premios_de_bodega(slug) y premios_de_vino(slug): parten de la bodega o del vino por
--     su slug y bajan por índice (≈10 ms). Security invoker: la RLS de premios sigue
--     ocultando lo que oculta el admin.

-- (1) Mapa precalculado ------------------------------------------------------------------

alter function public.mapa_bodegas() rename to mapa_bodegas_calculo;
revoke execute on function public.mapa_bodegas_calculo() from public, anon, authenticated;

create materialized view public.mapa_bodegas_mv as
  select distinct on (id) * from public.mapa_bodegas_calculo() order by id;

create unique index mapa_bodegas_mv_id_idx on public.mapa_bodegas_mv (id);

-- Solo se lee a través de mapa_bodegas().
revoke all on public.mapa_bodegas_mv from public, anon, authenticated;

create function public.mapa_bodegas()
returns table (
  id uuid, slug text, nombre text, municipio text, provincia text, lat double precision, lng double precision,
  "precision" text, origen text, denominaciones text[], provincia_slug text, tipos text[],
  precio_min numeric, precio_max numeric, enoturismo boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.slug, m.nombre, m.municipio, m.provincia, m.lat, m.lng, m."precision", m.origen,
         m.denominaciones, m.provincia_slug, m.tipos, m.precio_min, m.precio_max, m.enoturismo
  from public.mapa_bodegas_mv m;
$$;

revoke execute on function public.mapa_bodegas() from public;
grant execute on function public.mapa_bodegas() to anon, authenticated;

create function public.refrescar_mapa_bodegas()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  refresh materialized view concurrently public.mapa_bodegas_mv;
end;
$$;

revoke execute on function public.refrescar_mapa_bodegas() from public, anon, authenticated;
grant execute on function public.refrescar_mapa_bodegas() to service_role;

create extension if not exists pg_cron;

select cron.schedule('refrescar-mapa-bodegas', '*/15 * * * *', $$select public.refrescar_mapa_bodegas()$$);

-- (2) Premios por slug ---------------------------------------------------------------------

-- Misma forma que la consulta de PostgREST que sustituye: columnas del premio, el
-- certamen anidado y (en la de bodega) el vino premiado.
create function public.premios_de_bodega(p_slug text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(fila order by (fila ->> 'edicion')::int desc nulls first), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', p.id, 'anio', p.anio, 'edicion', p.edicion, 'medalla', p.medalla, 'puntos', p.puntos,
      'distincion', p.distincion, 'mencion', p.mencion, 'url', p.url,
      'certamen', jsonb_build_object('slug', c.slug, 'nombre', c.nombre, 'tipo', c.tipo,
                                     'escala_max', c.escala_max, 'orden', c.orden),
      'vino', jsonb_build_object('slug', v.slug, 'nombre', v.nombre)
    ) as fila
    from public.bodegas b
    join public.vinos v on v.bodega_id = b.id
    join public.premios p on p.vino_id = v.id
    join public.certamenes c on c.id = p.certamen_id
    where b.slug = p_slug
    order by p.edicion desc nulls first
    limit 500
  ) x;
$$;

create function public.premios_de_vino(p_slug text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(fila order by (fila ->> 'edicion')::int desc nulls first), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', p.id, 'anio', p.anio, 'edicion', p.edicion, 'medalla', p.medalla, 'puntos', p.puntos,
      'distincion', p.distincion, 'mencion', p.mencion, 'url', p.url,
      'certamen', jsonb_build_object('slug', c.slug, 'nombre', c.nombre, 'tipo', c.tipo,
                                     'escala_max', c.escala_max, 'orden', c.orden)
    ) as fila
    from public.vinos v
    join public.premios p on p.vino_id = v.id
    join public.certamenes c on c.id = p.certamen_id
    where v.slug = p_slug
  ) x;
$$;

revoke execute on function public.premios_de_bodega(text) from public;
revoke execute on function public.premios_de_vino(text) from public;
grant execute on function public.premios_de_bodega(text) to anon, authenticated;
grant execute on function public.premios_de_vino(text) to anon, authenticated;
