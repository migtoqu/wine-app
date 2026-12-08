-- Métrica de liquidez de precios para el admin: cuántos vinos tienen precio en 0, 1, 2 o ≥3
-- tiendas distintas, reparto por tienda y los vinos más vistos (últimos 30 días, según
-- metricas_clics) sin precio o con una sola tienda. Una oferta cuenta si está disponible, no
-- está oculta por el admin, su enlace no está oculto y la tienda está activa.
-- Solo admin; el resultado es un JSON pequeño (≤ 50 vinos por lista).

create or replace function public.liquidez_precios()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _desde date := (now() at time zone 'Europe/Madrid')::date - 29;
  _res jsonb;
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with of_ok as (
    select o.vino_id, o.tienda_id, o.formato_ml
      from public.ofertas o
      join public.tiendas t on t.id = o.tienda_id and t.activa
     where o.disponible and not o.oculta_admin and o.estado_enlace <> 'oculto'
  ),
  por_vino as (
    select v.id, v.nombre, v.slug,
           count(distinct o.tienda_id)::int as tiendas,
           count(distinct o.tienda_id) filter (where o.formato_ml = 750)::int as tiendas_75
      from public.vinos v left join of_ok o on o.vino_id = v.id
     group by v.id, v.nombre, v.slug
  ),
  vistas as (
    select entidad_id as vino_id, sum(veces)::int as visitas
      from public.metricas_clics
     where tipo = 'ficha_vino' and dia >= _desde
     group by entidad_id
  ),
  premiados as (
    select vino_id, count(*)::int as premios
      from public.premios where not oculto_admin
     group by vino_id
  )
  select jsonb_build_object(
    'total', (select count(*) from por_vino),
    'reparto', (select jsonb_build_object(
        'cero', count(*) filter (where tiendas = 0), 'una', count(*) filter (where tiendas = 1),
        'dos', count(*) filter (where tiendas = 2), 'tres_o_mas', count(*) filter (where tiendas >= 3)
      ) from por_vino),
    'reparto_75', (select jsonb_build_object(
        'cero', count(*) filter (where tiendas_75 = 0), 'una', count(*) filter (where tiendas_75 = 1),
        'dos', count(*) filter (where tiendas_75 = 2), 'tres_o_mas', count(*) filter (where tiendas_75 >= 3)
      ) from por_vino),
    'reparto_vistos', (select jsonb_build_object(
        'total', count(*),
        'cero', count(*) filter (where p.tiendas = 0), 'una', count(*) filter (where p.tiendas = 1),
        'dos', count(*) filter (where p.tiendas = 2), 'tres_o_mas', count(*) filter (where p.tiendas >= 3)
      ) from por_vino p join vistas s on s.vino_id = p.id),
    'por_tienda', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'ofertas', ofertas, 'vinos', vinos)
                       order by vinos desc, nombre)
        from (
          select t.id, t.nombre, count(o.vino_id)::int as ofertas, count(distinct o.vino_id)::int as vinos
            from public.tiendas t left join of_ok o on o.tienda_id = t.id
           where t.activa
           group by t.id, t.nombre
        ) x
    ), '[]'::jsonb),
    'mas_vistos', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'slug', slug, 'tiendas', tiendas, 'visitas', visitas)
                       order by visitas desc, nombre)
        from (
          select p.id, p.nombre, p.slug, p.tiendas, s.visitas
            from por_vino p join vistas s on s.vino_id = p.id
           where p.tiendas <= 1
           order by s.visitas desc, p.nombre limit 50
        ) x
    ), '[]'::jsonb),
    'mas_premiados', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'slug', slug, 'tiendas', tiendas, 'premios', premios)
                       order by premios desc, nombre)
        from (
          select p.id, p.nombre, p.slug, p.tiendas, q.premios
            from por_vino p join premiados q on q.vino_id = p.id
           where p.tiendas = 0
           order by q.premios desc, p.nombre limit 50
        ) x
    ), '[]'::jsonb)
  ) into _res;
  return _res;
end;
$$;

revoke execute on function public.liquidez_precios() from public, anon;
grant execute on function public.liquidez_precios() to authenticated;
