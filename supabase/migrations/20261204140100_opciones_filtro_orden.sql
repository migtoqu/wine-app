-- Orden explícito (grupo y posición dentro del grupo) para que el cliente pueda leerlo en
-- páginas: PostgREST corta las respuestas en 1.000 filas y solo las bodegas ya pasan de mil.
-- Las tiendas van antes que las bodegas.
create or replace function public.opciones_filtro_vinos()
returns table (grupo text, valor text, etiqueta text, num bigint)
language sql
stable
set search_path = ''
as $$
  select x.grupo, x.valor, x.etiqueta, x.num
  from (
    select 1 as g, row_number() over (order by d.nombre) as r,
           'denominacion'::text as grupo, d.slug as valor, d.nombre as etiqueta, count(*) as num
    from public.vinos v
    join public.denominaciones d on d.id = v.denominacion_id
    group by d.slug, d.nombre
    union all
    select 2, row_number() over (order by count(distinct a.vino_id) desc, u.nombre, u.slug),
           'variedad', u.slug, u.nombre, count(distinct a.vino_id)
    from public.anada_variedades av
    join public.anadas a on a.id = av.anada_id
    join public.variedades_uva u on u.id = av.variedad_id
    group by u.slug, u.nombre
    union all
    select 3, row_number() over (order by a.anio desc nulls last),
           'anio', coalesce(a.anio::text, 'sin'), coalesce(a.anio::text, ''), count(distinct a.vino_id)
    from public.anadas a
    group by a.anio
    union all
    -- Tiendas especializadas con ofertas visibles; las de bodega van juntas como 'directa'.
    select 4, row_number() over (order by count(distinct t.vino_id) desc, t.valor),
           'tienda', t.valor, t.etiqueta, count(distinct t.vino_id)
    from (
      select case when ti.tipo = 'bodega' then 'directa' else ti.slug end as valor,
             case when ti.tipo = 'bodega' then '' else ti.nombre end as etiqueta,
             o.vino_id
      from public.ofertas o
      join public.tiendas ti on ti.id = o.tienda_id
      where o.disponible and not o.oculta_admin and o.estado_enlace <> 'oculto' and ti.activa
    ) t
    group by t.valor, t.etiqueta
    union all
    select 5, row_number() over (order by b.nombre, b.slug),
           'bodega', b.slug, b.nombre, count(*)
    from public.vinos v
    join public.bodegas b on b.id = v.bodega_id
    group by b.slug, b.nombre
  ) x
  order by x.g, x.r
$$;
