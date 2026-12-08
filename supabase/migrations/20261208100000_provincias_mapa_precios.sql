-- Ideas de mapa.wine (2026-12-08): provincias con censo, filtros en el mapa y precio por
-- botella de cada bodega.
--
-- 1. provincias: tabla de referencia (código INE = dos primeros dígitos del CP), con su
--    comunidad y los nombres con que la escriben las fuentes.
-- 2. provincia_codigo(): provincia de una bodega por su CP o por el nombre escrito.
-- 3. Las bodegas españolas sin provincia pero con CP la reciben.
-- 4. mapa_bodegas() devuelve además D.O., provincia, tipos de vino, precio por botella y
--    enoturismo, para filtrar en el navegador.
-- 5. resumen_provincias(), detalle_provincia() y precio_botella_bodega().

-- 1 -------------------------------------------------------------------------------------
create table public.provincias (
  codigo     text primary key,
  nombre     text not null,
  slug       text not null unique,
  comunidad  text not null,
  -- Otras grafías (en minúsculas y sin tildes): «alacant», «gerona», «vizcaya»…
  alias      text[] not null default '{}',
  constraint provincias_codigo_check check (codigo ~ '^[0-9]{2}$'),
  constraint provincias_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

comment on table public.provincias is
  'Provincias españolas (código INE = dos primeros dígitos del código postal).';

alter table public.provincias enable row level security;
create policy "lectura publica" on public.provincias for select to anon, authenticated using (true);

insert into public.provincias (codigo, nombre, slug, comunidad, alias) values
  ('01', 'Álava', 'alava', 'País Vasco', '{araba,"araba/alava","alava/araba"}'),
  ('02', 'Albacete', 'albacete', 'Castilla-La Mancha', '{}'),
  ('03', 'Alicante', 'alicante', 'Comunidad Valenciana', '{alacant,"alicante/alacant"}'),
  ('04', 'Almería', 'almeria', 'Andalucía', '{}'),
  ('05', 'Ávila', 'avila', 'Castilla y León', '{}'),
  ('06', 'Badajoz', 'badajoz', 'Extremadura', '{}'),
  ('07', 'Illes Balears', 'illes-balears', 'Illes Balears', '{baleares,"islas baleares",mallorca,menorca,ibiza}'),
  ('08', 'Barcelona', 'barcelona', 'Cataluña', '{}'),
  ('09', 'Burgos', 'burgos', 'Castilla y León', '{}'),
  ('10', 'Cáceres', 'caceres', 'Extremadura', '{}'),
  ('11', 'Cádiz', 'cadiz', 'Andalucía', '{}'),
  ('12', 'Castellón', 'castellon', 'Comunidad Valenciana', '{castello,"castellon/castello","castello de la plana"}'),
  ('13', 'Ciudad Real', 'ciudad-real', 'Castilla-La Mancha', '{}'),
  ('14', 'Córdoba', 'cordoba', 'Andalucía', '{}'),
  ('15', 'A Coruña', 'a-coruna', 'Galicia', '{"la coruna",coruna}'),
  ('16', 'Cuenca', 'cuenca', 'Castilla-La Mancha', '{}'),
  ('17', 'Girona', 'girona', 'Cataluña', '{gerona}'),
  ('18', 'Granada', 'granada', 'Andalucía', '{}'),
  ('19', 'Guadalajara', 'guadalajara', 'Castilla-La Mancha', '{}'),
  ('20', 'Gipuzkoa', 'gipuzkoa', 'País Vasco', '{guipuzcoa}'),
  ('21', 'Huelva', 'huelva', 'Andalucía', '{}'),
  ('22', 'Huesca', 'huesca', 'Aragón', '{}'),
  ('23', 'Jaén', 'jaen', 'Andalucía', '{}'),
  ('24', 'León', 'leon', 'Castilla y León', '{}'),
  ('25', 'Lleida', 'lleida', 'Cataluña', '{lerida}'),
  ('26', 'La Rioja', 'la-rioja', 'La Rioja', '{rioja}'),
  ('27', 'Lugo', 'lugo', 'Galicia', '{}'),
  ('28', 'Madrid', 'madrid', 'Comunidad de Madrid', '{"comunidad de madrid"}'),
  ('29', 'Málaga', 'malaga', 'Andalucía', '{}'),
  ('30', 'Murcia', 'murcia', 'Región de Murcia', '{"region de murcia"}'),
  ('31', 'Navarra', 'navarra', 'Navarra', '{nafarroa}'),
  ('32', 'Ourense', 'ourense', 'Galicia', '{orense}'),
  ('33', 'Asturias', 'asturias', 'Asturias', '{}'),
  ('34', 'Palencia', 'palencia', 'Castilla y León', '{}'),
  ('35', 'Las Palmas', 'las-palmas', 'Canarias', '{"gran canaria",lanzarote,fuerteventura}'),
  ('36', 'Pontevedra', 'pontevedra', 'Galicia', '{}'),
  ('37', 'Salamanca', 'salamanca', 'Castilla y León', '{}'),
  ('38', 'Santa Cruz de Tenerife', 'santa-cruz-de-tenerife', 'Canarias', '{tenerife,"la palma","el hierro","la gomera"}'),
  ('39', 'Cantabria', 'cantabria', 'Cantabria', '{}'),
  ('40', 'Segovia', 'segovia', 'Castilla y León', '{}'),
  ('41', 'Sevilla', 'sevilla', 'Andalucía', '{}'),
  ('42', 'Soria', 'soria', 'Castilla y León', '{}'),
  ('43', 'Tarragona', 'tarragona', 'Cataluña', '{}'),
  ('44', 'Teruel', 'teruel', 'Aragón', '{}'),
  ('45', 'Toledo', 'toledo', 'Castilla-La Mancha', '{}'),
  ('46', 'Valencia', 'valencia', 'Comunidad Valenciana', '{"valencia/valencia"}'),
  ('47', 'Valladolid', 'valladolid', 'Castilla y León', '{}'),
  ('48', 'Bizkaia', 'bizkaia', 'País Vasco', '{vizcaya}'),
  ('49', 'Zamora', 'zamora', 'Castilla y León', '{}'),
  ('50', 'Zaragoza', 'zaragoza', 'Aragón', '{}'),
  ('51', 'Ceuta', 'ceuta', 'Ceuta', '{}'),
  ('52', 'Melilla', 'melilla', 'Melilla', '{}');

-- 2 -------------------------------------------------------------------------------------
-- Código de provincia: el del CP si es un CP español válido; si no, por el nombre escrito.
create or replace function public.provincia_codigo(p_provincia text, p_cp text)
returns text
language sql
stable
parallel safe
set search_path = ''
as $$
  select coalesce(
    (select substr(m[1], 1, 2)
       from regexp_match(coalesce(p_cp, ''), '(?<![0-9])([0-9]{5})(?![0-9])') m
      where substr(m[1], 1, 2)::int between 1 and 52),
    (select p.codigo
       from public.provincias p
      where p_provincia is not null
        and (lower(public.f_unaccent(btrim(p_provincia))) = lower(public.f_unaccent(p.nombre))
             or lower(public.f_unaccent(btrim(p_provincia))) = any (p.alias))
      limit 1)
  );
$$;

revoke execute on function public.provincia_codigo(text, text) from public;
grant execute on function public.provincia_codigo(text, text) to anon, authenticated;

-- 3 -------------------------------------------------------------------------------------
update public.bodegas b
   set provincia = p.nombre
  from public.provincias p
 where b.provincia is null
   and b.pais = 'ES'
   and p.codigo = public.provincia_codigo(null, b.codigo_postal);

-- 4 -------------------------------------------------------------------------------------
-- Cambia lo que devuelve: hay que borrarla antes. Las columnas nuevas van al final.
drop function if exists public.mapa_bodegas();

create function public.mapa_bodegas()
returns table (
  id uuid, slug text, nombre text, municipio text, provincia text,
  lat double precision, lng double precision, "precision" text, origen text,
  denominaciones text[], provincia_slug text, tipos text[],
  precio_min numeric, precio_max numeric, enoturismo boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with puntos as (
    select
      b.id as bodega_id, b.id, b.slug, b.nombre, b.municipio, b.provincia,
      extensions.st_y(b.ubicacion::extensions.geometry) as lat,
      extensions.st_x(b.ubicacion::extensions.geometry) as lng,
      case when f.slug = 'openstreetmap' then coalesce(r.datos ->> 'precision', 'municipio') else 'exacta' end as prec,
      case when f.slug = 'openstreetmap' then 'osm' else 'oficial' end as origen
    from public.bodegas b
    left join public.procedencia_campos p
      on p.entidad_tipo = 'bodega' and p.entidad_id = b.id and p.campo = 'ubicacion'
    left join public.fuentes f on f.id = p.fuente_id
    left join public.registros_fuente r on r.id = p.registro_id
    where b.ubicacion is not null and b.estado = 'activa'
    union all
    -- Id estable y distinto por sede (la lista del mapa usa el id como clave).
    select
      b.id, extensions.uuid_generate_v5(b.id, s.municipio), b.slug, b.nombre, s.municipio, s.provincia,
      s.lat, s.lng, 'exacta', 'oficial'
    from public.bodegas b
    cross join lateral public.sedes_de_bodegas(array[b.id]) s
    where b.estado = 'activa'
      and s.lat is not null
      and not s.principal
      and (b.ubicacion is null or extensions.st_distance(
            b.ubicacion, extensions.st_setsrid(extensions.st_makepoint(s.lng, s.lat), 4326)::extensions.geography) > 2000)
      and b.id in (
        select r.entidad_id from public.registros_fuente r
        join public.fuentes f2 on f2.id = r.fuente_id and f2.tipo = 'consejo_regulador'
        where r.entidad_tipo = 'bodega' and r.estado_emparejamiento = 'emparejado'
        group by r.entidad_id having count(*) > 1
      )
  ),
  ids as (select distinct bodega_id from puntos),
  dos as (
    select bd.bodega_id, array_agg(d.slug order by bd.principal desc, d.slug) as slugs
    from public.bodega_denominaciones bd
    join public.denominaciones d on d.id = bd.denominacion_id
    where bd.bodega_id in (select bodega_id from ids)
    group by bd.bodega_id
  ),
  tipos as (
    select v.bodega_id, array_agg(distinct v.tipo::text) as tipos
    from public.vinos v
    where v.bodega_id in (select bodega_id from ids)
    group by v.bodega_id
  ),
  precios as (
    select v.bodega_id, min(o.precio) as pmin, max(o.precio) as pmax
    from public.ofertas o
    join public.vinos v on v.id = o.vino_id
    join public.tiendas ti on ti.id = o.tienda_id
    where o.disponible and not o.oculta_admin and o.estado_enlace <> 'oculto' and ti.activa
      and o.moneda = 'EUR' and o.formato_ml = 750
      and v.bodega_id in (select bodega_id from ids)
    group by v.bodega_id
  ),
  turismo as (
    select distinct s.bodega_id from public.servicios_bodega s
    where s.activo and s.bodega_id in (select bodega_id from ids)
  )
  select
    x.id, x.slug, x.nombre, x.municipio, x.provincia, x.lat, x.lng, x.prec, x.origen,
    coalesce(dos.slugs, '{}'),
    pr.slug,
    coalesce(tipos.tipos, '{}'),
    precios.pmin, precios.pmax,
    turismo.bodega_id is not null
  from puntos x
  join public.bodegas b on b.id = x.bodega_id
  left join dos on dos.bodega_id = x.bodega_id
  left join tipos on tipos.bodega_id = x.bodega_id
  left join precios on precios.bodega_id = x.bodega_id
  left join turismo on turismo.bodega_id = x.bodega_id
  left join public.provincias pr
    on b.pais = 'ES'
   and pr.codigo = public.provincia_codigo(x.provincia, case when x.id = x.bodega_id then b.codigo_postal end);
$$;

revoke execute on function public.mapa_bodegas() from public;
grant execute on function public.mapa_bodegas() to anon, authenticated;

-- 5 -------------------------------------------------------------------------------------
-- Censo: bodegas españolas activas por provincia (por CP o nombre de provincia).
create or replace function public.resumen_provincias()
returns table (
  codigo text, nombre text, slug text, comunidad text,
  num_bodegas bigint, num_con_ubicacion bigint, num_vinos bigint
)
language sql
stable
set search_path = ''
as $$
  with b as (
    select b.id, b.ubicacion, public.provincia_codigo(b.provincia, b.codigo_postal) as cod
    from public.bodegas b
    where b.estado = 'activa' and b.pais = 'ES'
  )
  select
    p.codigo, p.nombre, p.slug, p.comunidad,
    count(b.id),
    count(b.ubicacion),
    coalesce(sum((select count(*) from public.vinos v where v.bodega_id = b.id)), 0)::bigint
  from public.provincias p
  left join b on b.cod = p.codigo
  group by p.codigo, p.nombre, p.slug, p.comunidad
  union all
  -- Las españolas de las que no sabemos la provincia (codigo null).
  select null, null, null, null, count(*), count(b.ubicacion), 0
  from b where b.cod is null
$$;

revoke execute on function public.resumen_provincias() from public;
grant execute on function public.resumen_provincias() to anon, authenticated;

-- Página de provincia: cifras, D.O., tipos de vino, precio y la lista entera de bodegas.
create or replace function public.detalle_provincia(p_slug text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with p as (select * from public.provincias where slug = p_slug),
  bs as (
    select b.*
    from public.bodegas b, p
    where b.estado = 'activa' and b.pais = 'ES'
      and public.provincia_codigo(b.provincia, b.codigo_postal) = p.codigo
  ),
  vs as (select v.* from public.vinos v where v.bodega_id in (select id from bs))
  select jsonb_build_object(
    'codigo', p.codigo,
    'nombre', p.nombre,
    'slug', p.slug,
    'comunidad', p.comunidad,
    'num_bodegas', (select count(*) from bs),
    'num_con_ubicacion', (select count(*) from bs where ubicacion is not null),
    'num_vinos', (select count(*) from vs),
    'total_espana', (select count(*) from public.bodegas where estado = 'activa' and pais = 'ES'),
    'denominaciones', coalesce((
      select jsonb_agg(jsonb_build_object('slug', d.slug, 'nombre', d.nombre, 'tipo', d.tipo, 'num', x.num)
                       order by x.num desc, d.nombre)
      from (
        select bd.denominacion_id, count(*) as num
        from public.bodega_denominaciones bd
        where bd.bodega_id in (select id from bs)
        group by bd.denominacion_id
      ) x
      join public.denominaciones d on d.id = x.denominacion_id
    ), '[]'::jsonb),
    'tipos', coalesce((
      select jsonb_agg(jsonb_build_object('tipo', t.tipo, 'num', t.num) order by t.num desc)
      from (select tipo, count(*) as num from vs group by tipo) t
    ), '[]'::jsonb),
    'bodegas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'slug', b.slug,
               'nombre', b.nombre,
               'municipio', b.municipio,
               'denominacion', (
                 select d.nombre from public.bodega_denominaciones bd
                 join public.denominaciones d on d.id = bd.denominacion_id
                 where bd.bodega_id = b.id
                 order by bd.principal desc, d.nombre limit 1),
               'num_vinos', (select count(*) from vs where vs.bodega_id = b.id))
             order by public.f_unaccent(b.nombre))
      from bs b
    ), '[]'::jsonb)
  )
  from p;
$$;

revoke execute on function public.detalle_provincia(text) from public;
grant execute on function public.detalle_provincia(text) to anon, authenticated;

-- «Precio por botella» de una bodega: ofertas visibles de sus vinos en botella de 75 cl.
create or replace function public.precio_botella_bodega(p_bodega uuid)
returns table (precio_min numeric, precio_max numeric, num_ofertas bigint)
language sql
stable
set search_path = ''
as $$
  select min(o.precio), max(o.precio), count(*)
  from public.ofertas o
  join public.vinos v on v.id = o.vino_id
  join public.tiendas ti on ti.id = o.tienda_id
  where v.bodega_id = p_bodega
    and o.disponible and not o.oculta_admin and o.estado_enlace <> 'oculto' and ti.activa
    and o.moneda = 'EUR' and o.formato_ml = 750;
$$;

revoke execute on function public.precio_botella_bodega(uuid) from public;
grant execute on function public.precio_botella_bodega(uuid) to anon, authenticated;
