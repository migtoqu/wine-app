-- Nombres alternativos de bodega en el buscador. Los consejos reguladores publican la
-- bodega con su razón social o con otro nombre («Marqués de Cáceres» para Unión
-- Vitivinícola, «Bodegas Protos» para Protos B. Ribera Duero de Peñafiel) y a menudo con
-- sus marcas. bodega_nombres guarda esos nombres desde registros_fuente (solo registros
-- emparejados) y un trigger la mantiene al día: al fusionar bodegas los registros pasan a
-- la que queda y sus nombres con ellos. Solo se guardan los nombres que, sin la forma
-- jurídica («S.L.», «Sdad. Coop.»…), no coinciden con el nombre de la ficha.

-- Clave de comparación: minúsculas, sin tildes ni puntuación ni forma jurídica final.
create or replace function public.clave_nombre_bodega(t text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select btrim(regexp_replace(
    btrim(regexp_replace(
      regexp_replace(public.normalizar_busqueda(t), '[.,;:()"\-]+', ' ', 'g'),
      '\s+', ' ', 'g')),
    '(\s+(s\s?l\s?u?|s\s?a\s?t?|s\s?a\s?u|s\s?c\s?a?|s\s?c\s?c\s?l|sccl|c\s?b|sdad\s+coop(\s+ltda)?|soc\s+coop|s\s+coop|coop\s+v))+$',
    ''))
$$;

create table public.bodega_nombres (
  id          uuid primary key default gen_random_uuid(),
  bodega_id   uuid not null references public.bodegas (id) on delete cascade,
  registro_id uuid not null references public.registros_fuente (id) on delete cascade,
  -- 'nombre': como la publica la fuente; 'marca': una de sus marcas.
  tipo        text not null,
  nombre      text not null,
  created_at  timestamptz not null default now(),
  constraint bodega_nombres_tipo_check check (tipo in ('nombre', 'marca')),
  constraint bodega_nombres_nombre_check check (char_length(nombre) between 2 and 200),
  constraint bodega_nombres_unico unique (registro_id, tipo, nombre)
);

create index bodega_nombres_bodega_id_idx on public.bodega_nombres (bodega_id);
create index bodega_nombres_nombre_trgm_idx
  on public.bodega_nombres using gin (public.f_unaccent(nombre) extensions.gin_trgm_ops);

alter table public.bodega_nombres enable row level security;
revoke all on public.bodega_nombres from anon, authenticated;
grant select on public.bodega_nombres to anon, authenticated;
grant select, insert, update, delete on public.bodega_nombres to service_role;
create policy "lectura publica" on public.bodega_nombres
  for select to anon, authenticated using (true);

-- Rehace los nombres de un registro. Security definer: los registros los escriben los
-- scrapers (service_role) y el admin, que no escribe en bodega_nombres directamente.
create or replace function public.sincronizar_bodega_nombres(p_registro uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.bodega_nombres where registro_id = p_registro;

  insert into public.bodega_nombres (bodega_id, registro_id, tipo, nombre)
  select distinct r.entidad_id, r.id, x.tipo, x.nombre
  from public.registros_fuente r
  join public.bodegas b on b.id = r.entidad_id
  cross join lateral (
    select 'nombre'::text as tipo, btrim(regexp_replace(r.datos->>'nombre', '\s+', ' ', 'g')) as nombre
    union all
    select 'marca', btrim(regexp_replace(m.valor, '\s+', ' ', 'g'))
    from jsonb_array_elements_text(
      case when jsonb_typeof(r.datos->'marcas') = 'array' then r.datos->'marcas' else '[]'::jsonb end
    ) as m(valor)
  ) x
  where r.id = p_registro
    and r.entidad_tipo = 'bodega'
    and r.estado_emparejamiento = 'emparejado'
    and char_length(x.nombre) between 2 and 200
    and public.clave_nombre_bodega(x.nombre) <> ''
    and public.clave_nombre_bodega(x.nombre) <> public.clave_nombre_bodega(b.nombre)
  on conflict do nothing;
end;
$$;

revoke execute on function public.sincronizar_bodega_nombres(uuid) from public, anon, authenticated;

create or replace function public.bodega_nombres_registro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.entidad_tipo = 'bodega'
     or (tg_op = 'UPDATE' and old.entidad_tipo is not distinct from 'bodega') then
    perform public.sincronizar_bodega_nombres(new.id);
  end if;
  return null;
end;
$$;

revoke execute on function public.bodega_nombres_registro() from public, anon, authenticated;

create trigger bodega_nombres_al_insertar
  after insert on public.registros_fuente
  for each row execute function public.bodega_nombres_registro();

create trigger bodega_nombres_al_actualizar
  after update of datos, entidad_tipo, entidad_id, estado_emparejamiento on public.registros_fuente
  for each row
  when (old.datos is distinct from new.datos
        or old.entidad_tipo is distinct from new.entidad_tipo
        or old.entidad_id is distinct from new.entidad_id
        or old.estado_emparejamiento is distinct from new.estado_emparejamiento)
  execute function public.bodega_nombres_registro();

-- Carga inicial.
select public.sincronizar_bodega_nombres(r.id)
from public.registros_fuente r
where r.entidad_tipo = 'bodega' and r.estado_emparejamiento = 'emparejado';

-- Búsqueda: las tres funciones buscan también en bodega_nombres (misma firma).

create or replace function public.buscar_catalogo(q text, limite integer default 5)
returns table (
  entidad text, id uuid, slug text, nombre text, subtitulo text,
  tipo_vino public.tipo_vino, relevancia real
)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
declare
  _qn text := public.normalizar_busqueda(buscar_catalogo.q);
  _patron text := public.patron_contiene(buscar_catalogo.q);
  _lim integer := least(greatest(coalesce(buscar_catalogo.limite, 5), 1), 20);
begin
  if coalesce(length(_qn), 0) < 2 then
    return;
  end if;
  -- Umbral del operador indexable <% (solo en esta transacción).
  perform set_config('pg_trgm.word_similarity_threshold', '0.4', true);

  return query
  with bodegas_coinciden as (
    select x.id, max(x.rel) as rel
    from (
      select b.id, public.relevancia_nombre(_qn, b.nombre) as rel
      from public.bodegas b
      where _qn operator(extensions.<%) public.f_unaccent(b.nombre)
         or public.f_unaccent(b.nombre) ilike _patron
      union all
      -- Otros nombres de la bodega (razón social, consejo regulador, marcas).
      select n.bodega_id,
             (public.relevancia_nombre(_qn, n.nombre) * case n.tipo when 'nombre' then 0.95 else 0.85 end)::real
      from public.bodega_nombres n
      where _qn operator(extensions.<%) public.f_unaccent(n.nombre)
         or public.f_unaccent(n.nombre) ilike _patron
    ) x
    group by x.id
  ),
  vinos_coinciden as (
    select x.id, max(x.rel) as rel
    from (
      select v.id, public.relevancia_nombre(_qn, v.nombre) as rel
      from public.vinos v
      where _qn operator(extensions.<%) public.f_unaccent(v.nombre)
         or public.f_unaccent(v.nombre) ilike _patron
      union all
      select v.id, (bc.rel * 0.8)::real
      from bodegas_coinciden bc
      join public.vinos v on v.bodega_id = bc.id
    ) x
    group by x.id
  ),
  resultados as (
    select
      'vino'::text as entidad, v.id, v.slug, v.nombre, b.nombre as subtitulo,
      v.tipo as tipo_vino, vc.rel as relevancia,
      row_number() over (order by vc.rel desc, length(v.nombre), v.nombre, v.id) as n
    from vinos_coinciden vc
    join public.vinos v on v.id = vc.id
    join public.bodegas b on b.id = v.bodega_id
    union all
    select
      'bodega'::text, b.id, b.slug, b.nombre,
      nullif(concat_ws(', ', b.municipio, b.provincia), ''),
      null::public.tipo_vino, bc.rel,
      row_number() over (order by bc.rel desc, length(b.nombre), b.nombre, b.id)
    from bodegas_coinciden bc
    join public.bodegas b on b.id = bc.id
  )
  select r.entidad, r.id, r.slug, r.nombre, r.subtitulo, r.tipo_vino, r.relevancia
  from resultados r
  where r.n <= _lim
  order by r.entidad desc, r.n;  -- primero vinos, luego bodegas
end;
$$;

create or replace function public.listar_vinos(
  q text default null,
  tipos public.tipo_vino[] default null,
  crianzas public.crianza_vino[] default null,
  denominaciones text[] default null,
  variedades text[] default null,
  anio smallint default null,
  sin_anada boolean default false,
  bodega text default null,
  orden text default 'relevancia',
  limite integer default 24,
  desplazamiento integer default 0,
  precio_min numeric default null,
  precio_max numeric default null,
  tienda text default null,
  puntos_min numeric default null,
  medalla text default null
)
returns table (
  id uuid, slug text, nombre text, tipo public.tipo_vino, crianza public.crianza_vino,
  bodega_slug text, bodega_nombre text, denominacion_slug text, denominacion_nombre text,
  anios smallint[], imagen_url text, imagen_alt text, relevancia real, total bigint,
  precio_desde numeric
)
language plpgsql
stable
set search_path = ''
as $$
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
    coalesce(p.precio, public.precio_desde_vino(p.id))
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
$$;

create or replace function public.listar_bodegas(
  q text default null,
  denominacion text default null,
  limite integer default 24,
  desplazamiento integer default 0,
  servicios public.tipo_servicio[] default null
)
returns table (
  id uuid, slug text, nombre text, municipio text, provincia text,
  denominacion_nombre text, num_vinos bigint, imagen_url text, imagen_alt text,
  imagen_tipo text, relevancia real, total bigint
)
language plpgsql
stable
set search_path = ''
as $$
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
      b.id, b.slug, b.nombre, b.municipio, b.provincia, c.rel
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
    p.rel, p.total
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
$$;
