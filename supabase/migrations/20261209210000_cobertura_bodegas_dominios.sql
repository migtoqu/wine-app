-- La vista de cobertura tardaba ~24 s (el panel no cargaba): por cada bodega sin registro de su web
-- recorría todas las fuentes aplicando una regex (898 × 13 ms), y contaba los registros con tres
-- subconsultas. Ahora el dominio de bodegas y fuentes se calcula una vez y se cruza por hash, y los
-- tres conteos salen de una sola pasada por el índice (fuente_id, entidad_tipo, estado).
create or replace view public.cobertura_bodegas_estado with (security_invoker = true) as
with fuente as (
  select distinct on (r.entidad_id) r.entidad_id as bodega_id, r.fuente_id
  from registros_fuente r
  join fuentes fw on fw.id = r.fuente_id and fw.tipo = 'bodega' and fw.slug <> 'webs-bodegas'
  where r.entidad_tipo = 'bodega' and r.estado_emparejamiento = 'emparejado'
  order by r.entidad_id, r.updated_at desc
), dominio as materialized (
  select distinct on (dominio) id, dominio
  from (
    select f.id, lower(regexp_replace(f.url_base, '^https?://(www\d*\.)?([^/:]+).*$', '\2')) as dominio
    from fuentes f
    where f.tipo = 'bodega' and f.url_base is not null
  ) s
  order by dominio, id
), web as materialized (
  select c.bodega_id, lower(regexp_replace(b.web, '^https?://(www\d*\.)?([^/:]+).*$', '\2')) as dominio
  from cobertura_bodegas c join bodegas b on b.id = c.bodega_id
  where b.web is not null
)
select c.bodega_id,
  b.nombre,
  b.slug,
  b.web,
  b.provincia,
  (select string_agg(d.nombre, ', ' order by d.nombre)
     from bodega_denominaciones bd join denominaciones d on d.id = bd.denominacion_id
    where bd.bodega_id = b.id) as denominaciones,
  (select count(*) from vinos v where v.bodega_id = b.id) as vinos,
  coalesce(x.fichas_vino, 0::bigint) as fichas_vino_web,
  coalesce(x.enoturismo, 0::bigint) as enoturismo_web,
  coalesce(x.en_revision, 0::bigint) as en_revision,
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
  c.revision,
  c.adaptador,
  c.web_propuesta,
  c.nota,
  c.revisada_en
from cobertura_bodegas c
join bodegas b on b.id = c.bodega_id
left join fuente f on f.bodega_id = b.id
left join web w on w.bodega_id = c.bodega_id
left join dominio dm on dm.dominio = w.dominio
left join fuentes fu on fu.id = coalesce(f.fuente_id, dm.id)
left join lateral (
  select count(*) filter (where r.entidad_tipo = 'anada' and r.estado_emparejamiento = 'emparejado') as fichas_vino,
         count(*) filter (where r.entidad_tipo = 'servicio_bodega' and r.estado_emparejamiento = 'emparejado') as enoturismo,
         count(*) filter (where r.estado_emparejamiento = 'revision') as en_revision
  from registros_fuente r
  where r.fuente_id = fu.id
) x on fu.id is not null;
