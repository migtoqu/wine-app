-- Buscador: filtro por país de la bodega (código ISO o 'fuera' = fuera de España) y
-- país y región de la bodega en los resultados (para enseñar el origen de los vinos
-- extranjeros y de los que no tienen D.O.). Parámetro nuevo con valor por defecto:
-- las llamadas existentes no cambian. Las firmas cambian: se borran y se vuelven a crear.

drop function if exists public.listar_vinos(
  text, public.tipo_vino[], public.crianza_vino[], text[], text[], smallint, boolean, text,
  text, integer, integer, numeric, numeric, text, numeric, text
);
drop function if exists public.listar_bodegas(text, text, integer, integer, public.tipo_servicio[]);

CREATE FUNCTION public.listar_vinos(q text DEFAULT NULL::text, tipos tipo_vino[] DEFAULT NULL::tipo_vino[], crianzas crianza_vino[] DEFAULT NULL::crianza_vino[], denominaciones text[] DEFAULT NULL::text[], variedades text[] DEFAULT NULL::text[], anio smallint DEFAULT NULL::smallint, sin_anada boolean DEFAULT false, bodega text DEFAULT NULL::text, orden text DEFAULT 'relevancia'::text, limite integer DEFAULT 24, desplazamiento integer DEFAULT 0, precio_min numeric DEFAULT NULL::numeric, precio_max numeric DEFAULT NULL::numeric, tienda text DEFAULT NULL::text, puntos_min numeric DEFAULT NULL::numeric, medalla text DEFAULT NULL::text, pais text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, slug text, nombre text, tipo tipo_vino, crianza crianza_vino, bodega_slug text, bodega_nombre text, denominacion_slug text, denominacion_nombre text, anios smallint[], imagen_url text, imagen_alt text, relevancia real, total bigint, precio_desde numeric, bodega_pais text, bodega_region text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  _qn text := public.normalizar_busqueda(listar_vinos.q);
  _patron text := public.patron_contiene(listar_vinos.q);
  _con_q boolean := coalesce(length(public.normalizar_busqueda(listar_vinos.q)), 0) >= 2;
begin
  perform set_config('pg_trgm.word_similarity_threshold', '0.4', true);

  return query
  with coincidencias as (
    -- Sin texto de búsqueda (_con_q falso) el planificador ni recorre las tablas.
    select x.id, max(x.rel) as rel
    from (
      select v.id, public.relevancia_nombre(_qn, v.nombre) as rel
      from public.vinos v
      where _con_q
        and (_qn operator(extensions.<%) public.f_unaccent(v.nombre)
             or public.f_unaccent(v.nombre) ilike _patron)
      union all
      select v.id, (public.relevancia_nombre(_qn, b.nombre) * 0.8)::real
      from public.bodegas b
      join public.vinos v on v.bodega_id = b.id
      where _con_q
        and (_qn operator(extensions.<%) public.f_unaccent(b.nombre)
             or public.f_unaccent(b.nombre) ilike _patron)
      union all
      -- Otros nombres de la bodega (razón social, nombre en el consejo regulador, marcas).
      select v.id, (public.relevancia_nombre(_qn, n.nombre) * 0.75)::real
      from public.bodega_nombres n
      join public.vinos v on v.bodega_id = n.bodega_id
      where _con_q
        and (_qn operator(extensions.<%) public.f_unaccent(n.nombre)
             or public.f_unaccent(n.nombre) ilike _patron)
    ) x
    group by x.id
  ),
  filtrados as (
    select v.id, v.slug, v.nombre, v.tipo, v.crianza, v.bodega_id, v.denominacion_id,
           v.created_at, c.rel,
           case when listar_vinos.orden = 'precio'
                  or listar_vinos.precio_min is not null or listar_vinos.precio_max is not null
                then public.precio_desde_vino(v.id) end as precio
    from public.vinos v
    left join coincidencias c on c.id = v.id
    where (not _con_q or c.id is not null)
      and (listar_vinos.tipos is null or v.tipo = any (listar_vinos.tipos))
      and (listar_vinos.crianzas is null or v.crianza = any (listar_vinos.crianzas))
      and (
        listar_vinos.denominaciones is null
        or exists (
          select 1 from public.denominaciones d
          where d.id = v.denominacion_id and d.slug = any (listar_vinos.denominaciones)
        )
      )
      and (
        listar_vinos.variedades is null
        or exists (
          select 1
          from public.anadas a
          join public.anada_variedades av on av.anada_id = a.id
          join public.variedades_uva u on u.id = av.variedad_id
          where a.vino_id = v.id and u.slug = any (listar_vinos.variedades)
        )
      )
      and (
        listar_vinos.anio is null
        or exists (select 1 from public.anadas a where a.vino_id = v.id and a.anio = listar_vinos.anio)
      )
      and (
        not coalesce(listar_vinos.sin_anada, false)
        or exists (select 1 from public.anadas a where a.vino_id = v.id and a.anio is null)
      )
      and (
        listar_vinos.bodega is null
        or exists (select 1 from public.bodegas b where b.id = v.bodega_id and b.slug = listar_vinos.bodega)
      )
      -- Tienda: una oferta visible y disponible en esa tienda ('directa' = la tienda online
      -- de cualquier bodega).
      and (
        listar_vinos.tienda is null
        or exists (
          select 1
          from public.ofertas o
          join public.tiendas t on t.id = o.tienda_id
          where o.vino_id = v.id and o.disponible and not o.oculta_admin
            and o.estado_enlace <> 'oculto' and t.activa
            and (case when listar_vinos.tienda = 'directa' then t.tipo = 'bodega'
                      else t.slug = listar_vinos.tienda end)
        )
      )
      -- Puntuación mínima en escala de 100 (Jancis Robinson puntúa sobre 20).
      and (
        listar_vinos.puntos_min is null
        or exists (
          select 1
          from public.premios pr
          join public.certamenes ce on ce.id = pr.certamen_id
          where pr.vino_id = v.id and not pr.oculto_admin and pr.puntos is not null
            and pr.puntos * 100.0 / coalesce(ce.escala_max, 100) >= listar_vinos.puntos_min
        )
      )
      -- País de la bodega: código ISO o 'fuera' (cualquiera salvo España).
      and (
        listar_vinos.pais is null
        or exists (
          select 1 from public.bodegas b
          where b.id = v.bodega_id
            and (case when listar_vinos.pais = 'fuera' then b.pais <> 'ES' else b.pais = upper(listar_vinos.pais) end)
        )
      )
      -- Medalla en concurso: 'cualquiera' u 'oro' (oro o gran oro).
      and (
        listar_vinos.medalla is null
        or exists (
          select 1
          from public.premios pr
          where pr.vino_id = v.id and not pr.oculto_admin and pr.medalla is not null
            and (listar_vinos.medalla <> 'oro' or pr.medalla in ('oro', 'gran_oro'))
        )
      )
  ),
  -- Filtro de precio: solo vinos con oferta y precio «desde» en el rango.
  con_precio as (
    select f.* from filtrados f
    where (listar_vinos.precio_min is null or f.precio >= listar_vinos.precio_min)
      and (listar_vinos.precio_max is null or f.precio <= listar_vinos.precio_max)
      and (listar_vinos.precio_min is null and listar_vinos.precio_max is null or f.precio is not null)
  ),
  pagina as (
    select f.*, count(*) over () as total
    from con_precio f
    order by
      case when listar_vinos.orden = 'precio' then f.precio end asc nulls last,
      case when listar_vinos.orden = 'novedad' then f.created_at end desc nulls last,
      case when listar_vinos.orden = 'relevancia' then f.rel end desc nulls last,
      public.f_unaccent(f.nombre), f.id
    limit least(greatest(coalesce(listar_vinos.limite, 24), 1), 48)
    offset least(greatest(coalesce(listar_vinos.desplazamiento, 0), 0), 10000)
  )
  select
    p.id, p.slug, p.nombre, p.tipo, p.crianza,
    b.slug, b.nombre, d.slug, d.nombre,
    (select array_agg(a.anio order by a.anio desc nulls last)
       from public.anadas a where a.vino_id = p.id),
    img.url, img.alt, p.rel, p.total,
    coalesce(p.precio, public.precio_desde_vino(p.id)),
    b.pais, b.region
  from pagina p
  join public.bodegas b on b.id = p.bodega_id
  left join public.denominaciones d on d.id = p.denominacion_id
  -- Imagen: la del vino si la hay; si no, la de la añada más reciente
  -- (los scrapers cuelgan la botella de la añada). Nunca las ocultas.
  left join lateral (
    select i.url, i.alt
    from (
      select i.url, i.alt, 0 as grupo, null::smallint as anio, i.tipo, i.principal, i.orden
      from public.imagenes i
      where i.vino_id = p.id and i.estado_enlace <> 'oculto'
      union all
      select i.url, i.alt, 1, a.anio, i.tipo, i.principal, i.orden
      from public.anadas a
      join public.imagenes i on i.anada_id = a.id
      where a.vino_id = p.id and i.estado_enlace <> 'oculto'
    ) i
    order by i.grupo, (i.tipo = 'botella') desc, i.anio desc nulls last, i.principal desc, i.orden
    limit 1
  ) img on true
  order by
    case when listar_vinos.orden = 'precio' then p.precio end asc nulls last,
    case when listar_vinos.orden = 'novedad' then p.created_at end desc nulls last,
    case when listar_vinos.orden = 'relevancia' then p.rel end desc nulls last,
    public.f_unaccent(p.nombre), p.id;
end;
$function$;

CREATE FUNCTION public.listar_bodegas(q text DEFAULT NULL::text, denominacion text DEFAULT NULL::text, limite integer DEFAULT 24, desplazamiento integer DEFAULT 0, servicios tipo_servicio[] DEFAULT NULL::tipo_servicio[], pais text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, slug text, nombre text, municipio text, provincia text, denominacion_nombre text, num_vinos bigint, imagen_url text, imagen_alt text, imagen_tipo text, relevancia real, total bigint, pais_iso text, region text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  _qn text := public.normalizar_busqueda(listar_bodegas.q);
  _patron text := public.patron_contiene(listar_bodegas.q);
  _con_q boolean := coalesce(length(public.normalizar_busqueda(listar_bodegas.q)), 0) >= 2;
begin
  perform set_config('pg_trgm.word_similarity_threshold', '0.4', true);

  return query
  with coincidencias as (
    -- Por su nombre o por otro de sus nombres (razón social, consejo regulador, marcas).
    select x.id, max(x.rel) as rel
    from (
      select b.id, public.relevancia_nombre(_qn, b.nombre) as rel
      from public.bodegas b
      where _con_q
        and (_qn operator(extensions.<%) public.f_unaccent(b.nombre)
             or public.f_unaccent(b.nombre) ilike _patron)
      union all
      select n.bodega_id,
             (public.relevancia_nombre(_qn, n.nombre) * case n.tipo when 'nombre' then 0.95 else 0.85 end)::real
      from public.bodega_nombres n
      where _con_q
        and (_qn operator(extensions.<%) public.f_unaccent(n.nombre)
             or public.f_unaccent(n.nombre) ilike _patron)
    ) x
    group by x.id
  ),
  filtradas as (
    select
      b.id, b.slug, b.nombre, b.municipio, b.provincia, b.pais, b.region, c.rel
    from public.bodegas b
    left join coincidencias c on c.id = b.id
    where (not _con_q or c.id is not null)
      and (
        listar_bodegas.denominacion is null
        or exists (
          select 1
          from public.bodega_denominaciones bd
          join public.denominaciones d on d.id = bd.denominacion_id
          where bd.bodega_id = b.id and d.slug = listar_bodegas.denominacion
        )
      )
      -- País: código ISO o 'fuera' (cualquiera salvo España).
      and (
        listar_bodegas.pais is null
        or (case when listar_bodegas.pais = 'fuera' then b.pais <> 'ES' else b.pais = upper(listar_bodegas.pais) end)
      )
      -- Enoturismo: la bodega ofrece al menos uno de los servicios pedidos.
      and (
        listar_bodegas.servicios is null
        or exists (
          select 1 from public.servicios_bodega s
          where s.bodega_id = b.id and s.activo and s.tipo = any (listar_bodegas.servicios)
        )
      )
  ),
  pagina as (
    select f.*, count(*) over () as total
    from filtradas f
    order by f.rel desc nulls last, public.f_unaccent(f.nombre), f.id
    limit least(greatest(coalesce(listar_bodegas.limite, 24), 1), 48)
    offset least(greatest(coalesce(listar_bodegas.desplazamiento, 0), 0), 10000)
  )
  select
    p.id, p.slug, p.nombre, p.municipio, p.provincia,
    (select d.nombre
       from public.bodega_denominaciones bd
       join public.denominaciones d on d.id = bd.denominacion_id
      where bd.bodega_id = p.id
      order by bd.principal desc, d.nombre
      limit 1),
    (select count(*) from public.vinos v where v.bodega_id = p.id),
    coalesce(img.url, bot.url), coalesce(img.alt, bot.alt),
    case when img.url is not null then img.tipo::text when bot.url is not null then 'botella' end,
    p.rel, p.total, p.pais, p.region
  from pagina p
  left join lateral (
    select i.url, i.alt, i.tipo
    from public.imagenes i
    where i.bodega_id = p.id and i.estado_enlace <> 'oculto'
    order by i.principal desc, (i.tipo = 'bodega') desc, i.orden
    limit 1
  ) img on true
  -- Respaldo: botella de un vino de la bodega (del vino o de su añada más reciente).
  left join lateral (
    select x.url, x.alt
    from (
      select i.url, i.alt, a.anio, i.principal, i.orden
      from public.vinos v
      join public.anadas a on a.vino_id = v.id
      join public.imagenes i on i.anada_id = a.id
      where v.bodega_id = p.id and i.tipo = 'botella' and i.estado_enlace <> 'oculto'
      union all
      select i.url, i.alt, null::smallint, i.principal, i.orden
      from public.vinos v
      join public.imagenes i on i.vino_id = v.id
      where v.bodega_id = p.id and i.tipo = 'botella' and i.estado_enlace <> 'oculto'
    ) x
    where img.url is null
    order by x.anio desc nulls last, x.principal desc, x.orden
    limit 1
  ) bot on true
  order by p.rel desc nulls last, public.f_unaccent(p.nombre), p.id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.opciones_filtro_vinos()
 RETURNS TABLE(grupo text, valor text, etiqueta text, num bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
    union all
    -- País de la bodega (la etiqueta la pone la interfaz en su idioma).
    select 6, row_number() over (order by count(*) desc, b.pais),
           'pais', b.pais, b.pais, count(*)
    from public.vinos v
    join public.bodegas b on b.id = v.bodega_id
    group by b.pais
  ) x
  order by x.g, x.r
$function$;

revoke execute on function public.listar_vinos(
  text, public.tipo_vino[], public.crianza_vino[], text[], text[], smallint, boolean, text,
  text, integer, integer, numeric, numeric, text, numeric, text, text
) from public;
grant execute on function public.listar_vinos(
  text, public.tipo_vino[], public.crianza_vino[], text[], text[], smallint, boolean, text,
  text, integer, integer, numeric, numeric, text, numeric, text, text
) to anon, authenticated, service_role;

revoke execute on function public.listar_bodegas(text, text, integer, integer, public.tipo_servicio[], text) from public;
grant execute on function public.listar_bodegas(text, text, integer, integer, public.tipo_servicio[], text)
  to anon, authenticated, service_role;
