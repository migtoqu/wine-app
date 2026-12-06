-- Bodegas con varias sedes y grupos de bodegas.
--
-- 1) Sedes. Una misma bodega puede estar inscrita en varios consejos reguladores con una
--    instalación distinta en cada uno (Yllera: Curiel de Duero en Ribera, Rueda en Rueda).
--    El emparejamiento junta esos registros en una ficha, pero la ficha solo guarda una
--    dirección. sedes_bodega() devuelve todas las ubicaciones que publican los consejos
--    (registros emparejados, datos->'campos'), una por municipio, con la D.O. del consejo.
--
-- 2) Grupos. Bodegas distintas de un mismo grupo (Vega Sicilia y Alión, Cvne y Viña Real…)
--    tienen fichas separadas. grupos_bodega las agrupa; se siembran por dominio web
--    compartido y el admin puede ajustarlos (bodegas.grupo_id).

-- Sedes ---------------------------------------------------------------------------------

create or replace function public.sedes_de_bodegas(p_bodegas uuid[])
returns table (
  bodega_id uuid, municipio text, provincia text, direccion text, codigo_postal text,
  lat double precision, lng double precision,
  denominacion_slug text, denominacion_nombre text, denominacion_tipo text, principal boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with regs as (
    select
      r.entidad_id as bodega_id,
      r.fuente_id,
      nullif(btrim(r.datos->'campos'->>'municipio'), '') as municipio,
      nullif(btrim(r.datos->'campos'->>'provincia'), '') as provincia,
      nullif(btrim(r.datos->'campos'->>'direccion'), '') as direccion,
      nullif(btrim(r.datos->'campos'->>'codigo_postal'), '') as codigo_postal,
      case when r.datos->'campos'->>'ubicacion' like 'SRID=4326;POINT(%'
           then extensions.st_geogfromtext(r.datos->'campos'->>'ubicacion') end as punto
    from public.registros_fuente r
    join public.fuentes f on f.id = r.fuente_id and f.tipo = 'consejo_regulador'
    where r.entidad_tipo = 'bodega'
      and r.estado_emparejamiento = 'emparejado'
      and r.entidad_id = any (p_bodegas)
  ),
  con_do as (
    select g.*,
      (select d.slug from public.bodega_denominaciones bd
         join public.denominaciones d on d.id = bd.denominacion_id
         join public.fuentes f on f.id = g.fuente_id
        where bd.bodega_id = g.bodega_id
          and public.normalizar_busqueda(f.nombre) like '%' || public.normalizar_busqueda(d.nombre)
        order by char_length(d.nombre) desc limit 1) as do_slug
    from regs g
    where g.municipio is not null
  ),
  unicas as (
    select distinct on (c.bodega_id, public.clave_nombre_bodega(c.municipio)) c.*
    from con_do c
    order by c.bodega_id, public.clave_nombre_bodega(c.municipio),
             (c.punto is not null) desc, (c.direccion is not null) desc
  ),
  -- Un consejo escribe «Oyón» y otro «Oyón - Oion»; «La Granada» y «La Granada del
  -- Penedès»: se queda el nombre más largo.
  unicas_sin_variantes as (
    select u.* from unicas u
    where not exists (
      select 1 from unicas o
      where o.bodega_id = u.bodega_id
        and public.clave_nombre_bodega(o.municipio) <> public.clave_nombre_bodega(u.municipio)
        and public.clave_nombre_bodega(o.municipio) like '%' || public.clave_nombre_bodega(u.municipio) || '%'
    )
  )
  select
    u.bodega_id, u.municipio, u.provincia, u.direccion, u.codigo_postal,
    extensions.st_y(u.punto::extensions.geometry), extensions.st_x(u.punto::extensions.geometry),
    d.slug, d.nombre, d.tipo::text,
    public.clave_nombre_bodega(u.municipio) = public.clave_nombre_bodega(coalesce(b.municipio, ''))
  from unicas_sin_variantes u
  join public.bodegas b on b.id = u.bodega_id
  left join public.denominaciones d on d.slug = u.do_slug
  order by u.bodega_id,
           public.clave_nombre_bodega(u.municipio) = public.clave_nombre_bodega(coalesce(b.municipio, '')) desc,
           u.municipio;
$$;

revoke execute on function public.sedes_de_bodegas(uuid[]) from public;
grant execute on function public.sedes_de_bodegas(uuid[]) to anon, authenticated;

-- Grupos --------------------------------------------------------------------------------

create table public.grupos_bodega (
  id         uuid primary key default gen_random_uuid(),
  nombre     text,
  dominio    text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint grupos_bodega_nombre_check check (nombre is null or char_length(nombre) between 2 and 200)
);

alter table public.grupos_bodega enable row level security;
revoke all on public.grupos_bodega from anon, authenticated;
grant select on public.grupos_bodega to anon, authenticated;
grant select, insert, update, delete on public.grupos_bodega to service_role;
create policy "lectura publica" on public.grupos_bodega
  for select to anon, authenticated using (true);

alter table public.bodegas
  add column grupo_id uuid references public.grupos_bodega (id) on delete set null;
create index bodegas_grupo_id_idx on public.bodegas (grupo_id) where grupo_id is not null;

-- Siembra: bodegas distintas que comparten dominio web.
insert into public.grupos_bodega (dominio)
select b.dominio
from public.bodegas b
where b.dominio is not null
group by b.dominio
having count(*) > 1
on conflict (dominio) do nothing;

update public.bodegas b
set grupo_id = g.id
from public.grupos_bodega g
where g.dominio = b.dominio and b.grupo_id is null;

-- Nuevas bodegas que comparten dominio con otra entran (o crean) su grupo.
create or replace function public.asignar_grupo_por_dominio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_grupo uuid;
begin
  if new.dominio is null or new.grupo_id is not null then
    return new;
  end if;
  select g.id into v_grupo from public.grupos_bodega g where g.dominio = new.dominio;
  if v_grupo is null and exists (
    select 1 from public.bodegas o
    where o.dominio = new.dominio and o.id <> new.id
  ) then
    insert into public.grupos_bodega (dominio) values (new.dominio)
    on conflict (dominio) do update set dominio = excluded.dominio
    returning id into v_grupo;
    update public.bodegas set grupo_id = v_grupo
    where dominio = new.dominio and id <> new.id and grupo_id is null;
  end if;
  new.grupo_id := v_grupo;
  return new;
end;
$$;

revoke execute on function public.asignar_grupo_por_dominio() from public, anon, authenticated;

create trigger bodegas_grupo_por_dominio
  before insert or update of dominio on public.bodegas
  for each row execute function public.asignar_grupo_por_dominio();

-- Mapa: además de la ubicación de la ficha, las otras sedes con coordenadas oficiales.
create or replace function public.mapa_bodegas()
returns table (
  id uuid, slug text, nombre text, municipio text, provincia text,
  lat double precision, lng double precision, "precision" text, origen text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    b.id, b.slug, b.nombre, b.municipio, b.provincia,
    extensions.st_y(b.ubicacion::extensions.geometry),
    extensions.st_x(b.ubicacion::extensions.geometry),
    case when f.slug = 'openstreetmap' then coalesce(r.datos ->> 'precision', 'municipio') else 'exacta' end,
    case when f.slug = 'openstreetmap' then 'osm' else 'oficial' end
  from public.bodegas b
  left join public.procedencia_campos p
    on p.entidad_tipo = 'bodega' and p.entidad_id = b.id and p.campo = 'ubicacion'
  left join public.fuentes f on f.id = p.fuente_id
  left join public.registros_fuente r on r.id = p.registro_id
  where b.ubicacion is not null and b.estado = 'activa'
  union all
  -- Id estable y distinto por sede (la lista del mapa usa el id como clave).
  select
    extensions.uuid_generate_v5(b.id, s.municipio), b.slug, b.nombre, s.municipio, s.provincia,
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
    );
$$;
revoke execute on function public.mapa_bodegas() from public;
grant execute on function public.mapa_bodegas() to anon, authenticated;
