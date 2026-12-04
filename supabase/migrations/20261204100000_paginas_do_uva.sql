-- Páginas de D.O. y de variedad de uva: resúmenes de lectura pública.
-- security invoker (por defecto): respetan la RLS de las tablas del catálogo.

-- Índice de D.O.: todas, con sus recuentos (las que aún no tienen bodegas salen con 0).
create or replace function public.resumen_denominaciones()
returns table(slug text, nombre text, tipo public.tipo_denominacion, comunidad text,
              num_bodegas bigint, num_vinos bigint)
language sql stable set search_path = ''
as $$
  select d.slug, d.nombre, d.tipo, d.comunidad,
         (select count(*) from public.bodega_denominaciones bd where bd.denominacion_id = d.id),
         (select count(*) from public.vinos v where v.denominacion_id = d.id)
  from public.denominaciones d
  order by public.f_unaccent(d.nombre);
$$;

-- Ficha de D.O.: datos propios, recuentos, vinos por tipo y uvas más usadas.
create or replace function public.detalle_denominacion(p_slug text)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'slug', d.slug, 'nombre', d.nombre, 'tipo', d.tipo, 'comunidad', d.comunidad,
    'descripcion', d.descripcion, 'web', d.web,
    'num_bodegas', (select count(*) from public.bodega_denominaciones bd where bd.denominacion_id = d.id),
    'num_vinos', (select count(*) from public.vinos v where v.denominacion_id = d.id),
    'num_premiados', (select count(distinct p.vino_id) from public.premios p
                        join public.vinos v on v.id = p.vino_id where v.denominacion_id = d.id),
    'tipos', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', t.tipo, 'num', t.n) order by t.n desc, t.tipo)
      from (select v.tipo, count(*) n from public.vinos v where v.denominacion_id = d.id group by v.tipo) t
    ), '[]'::jsonb),
    'variedades', coalesce((
      select jsonb_agg(jsonb_build_object('slug', u.slug, 'nombre', u.nombre, 'color', u.color, 'num', u.n)
                       order by u.n desc, u.nombre)
      from (
        select u.slug, u.nombre, u.color, count(distinct a.vino_id) n
        from public.vinos v
        join public.anadas a on a.vino_id = v.id
        join public.anada_variedades av on av.anada_id = a.id
        join public.variedades_uva u on u.id = av.variedad_id
        where v.denominacion_id = d.id
        group by u.slug, u.nombre, u.color
        order by n desc, u.nombre
        limit 12
      ) u
    ), '[]'::jsonb)
  )
  from public.denominaciones d
  where d.slug = p_slug;
$$;

-- Índice de uvas: todas, con el número de vinos que las llevan.
create or replace function public.resumen_variedades()
returns table(slug text, nombre text, color public.color_uva, sinonimos text[], num_vinos bigint)
language sql stable set search_path = ''
as $$
  select u.slug, u.nombre, u.color, u.sinonimos,
         (select count(distinct a.vino_id) from public.anada_variedades av
            join public.anadas a on a.id = av.anada_id where av.variedad_id = u.id)
  from public.variedades_uva u
  order by public.f_unaccent(u.nombre);
$$;

-- Ficha de uva: datos propios, recuentos y D.O. y tipos de vino donde más aparece.
create or replace function public.detalle_variedad(p_slug text)
returns jsonb
language sql stable set search_path = ''
as $$
  with vinos_uva as (
    select distinct a.vino_id
    from public.variedades_uva u
    join public.anada_variedades av on av.variedad_id = u.id
    join public.anadas a on a.id = av.anada_id
    where u.slug = p_slug
  )
  select jsonb_build_object(
    'slug', u.slug, 'nombre', u.nombre, 'color', u.color, 'sinonimos', to_jsonb(u.sinonimos),
    'num_vinos', (select count(*) from vinos_uva),
    'num_bodegas', (select count(distinct v.bodega_id) from vinos_uva x join public.vinos v on v.id = x.vino_id),
    'tipos', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', t.tipo, 'num', t.n) order by t.n desc, t.tipo)
      from (select v.tipo, count(*) n from vinos_uva x join public.vinos v on v.id = x.vino_id group by v.tipo) t
    ), '[]'::jsonb),
    'denominaciones', coalesce((
      select jsonb_agg(jsonb_build_object('slug', d.slug, 'nombre', d.nombre, 'tipo', d.tipo, 'num', d.n)
                       order by d.n desc, d.nombre)
      from (
        select d.slug, d.nombre, d.tipo, count(*) n
        from vinos_uva x
        join public.vinos v on v.id = x.vino_id
        join public.denominaciones d on d.id = v.denominacion_id
        group by d.slug, d.nombre, d.tipo
        order by n desc, d.nombre
        limit 12
      ) d
    ), '[]'::jsonb)
  )
  from public.variedades_uva u
  where u.slug = p_slug;
$$;

grant execute on function public.resumen_denominaciones() to anon, authenticated;
grant execute on function public.detalle_denominacion(text) to anon, authenticated;
grant execute on function public.resumen_variedades() to anon, authenticated;
grant execute on function public.detalle_variedad(text) to anon, authenticated;
