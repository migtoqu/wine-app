-- La vista contaba todos los registros_fuente en cada consulta y daba timeout con el crawler
-- escribiendo. Ahora cuenta por fuente con un índice que cubre el filtro.
create index if not exists registros_fuente_fuente_estado_idx
  on public.registros_fuente (fuente_id, entidad_tipo, estado_emparejamiento);

create or replace view public.cobertura_bodegas_estado with (security_invoker = true) as
with fuente as (
  select distinct on (r.entidad_id) r.entidad_id as bodega_id, r.fuente_id
  from public.registros_fuente r
  join public.fuentes fw on fw.id = r.fuente_id and fw.tipo = 'bodega' and fw.slug <> 'webs-bodegas'
  where r.entidad_tipo = 'bodega' and r.estado_emparejamiento = 'emparejado'
  order by r.entidad_id, r.updated_at desc
), dominio as (
  select f.id, lower(regexp_replace(f.url_base, '^https?://(www\d*\.)?([^/:]+).*$', '\2')) as dominio
  from public.fuentes f where f.tipo = 'bodega' and f.url_base is not null
)
select
  c.bodega_id, b.nombre, b.slug, b.web, b.provincia,
  (select string_agg(d.nombre, ', ' order by d.nombre) from public.bodega_denominaciones bd join public.denominaciones d on d.id = bd.denominacion_id where bd.bodega_id = b.id) as denominaciones,
  (select count(*) from public.vinos v where v.bodega_id = b.id) as vinos,
  coalesce(x.fichas_vino, 0) as fichas_vino_web,
  coalesce(x.enoturismo, 0) as enoturismo_web,
  coalesce(x.en_revision, 0) as en_revision,
  fu.id as fuente_id,
  fu.notas_robots,
  case
    when c.revision = 'completa' then 'completa'
    when c.revision = 'no_aplica' then 'no_aplica'
    when b.web is null then 'sin_web'
    when fu.id is not null and (not fu.activa or fu.notas_robots ilike '%excluida%') then 'bloqueada'
    when fu.id is null then 'sin_rastrear'
    when coalesce(x.fichas_vino, 0) = 0 and coalesce(x.enoturismo, 0) = 0 then 'sin_datos'
    when coalesce(x.enoturismo, 0) = 0 then 'solo_vinos'
    when coalesce(x.fichas_vino, 0) = 0 then 'solo_enoturismo'
    else 'con_datos'
  end as estado,
  c.revision, c.adaptador, c.web_propuesta, c.nota, c.revisada_en
from public.cobertura_bodegas c
join public.bodegas b on b.id = c.bodega_id
left join fuente f on f.bodega_id = b.id
left join lateral (
  select coalesce(f.fuente_id, (select dm.id from dominio dm
    where dm.dominio = lower(regexp_replace(b.web, '^https?://(www\d*\.)?([^/:]+).*$', '\2')) limit 1)) as id
) fid on true
left join public.fuentes fu on fu.id = fid.id
left join lateral (
  select
    (select count(*) from public.registros_fuente r where r.fuente_id = fu.id and r.entidad_tipo = 'anada' and r.estado_emparejamiento = 'emparejado') as fichas_vino,
    (select count(*) from public.registros_fuente r where r.fuente_id = fu.id and r.entidad_tipo = 'servicio_bodega' and r.estado_emparejamiento = 'emparejado') as enoturismo,
    (select count(*) from public.registros_fuente r where r.fuente_id = fu.id and r.estado_emparejamiento = 'revision') as en_revision
  where fu.id is not null
) x on true;

revoke all on public.cobertura_bodegas_estado from public, anon, authenticated;
