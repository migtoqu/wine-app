-- Cobertura de bodegas: la lista de trabajo para llevar cada bodega española de su propia web
-- a la app (vinos, añadas, enoturismo, historia). Una fila por bodega; el estado automático se
-- calcula en la vista y el manual (revisada a mano, adaptador propio, nota) vive en la tabla.
-- Solo service_role: es una herramienta interna, no un dato de la app.

create table public.cobertura_bodegas (
  bodega_id uuid primary key references public.bodegas(id) on delete cascade,
  -- Revisión a mano: la bodega se da por completa cuando sus vinos y su enoturismo coinciden
  -- con su web oficial. «no_aplica»: no es una bodega (distribuidor, cooperativa sin web propia…).
  revision text not null default 'pendiente' check (revision in ('pendiente', 'en_curso', 'completa', 'no_aplica')),
  -- Dominio con adaptador propio en scrapers/fuentes/webs-bodegas/adaptadores (lo rellena el script).
  adaptador text,
  -- Web encontrada a mano o por descubrimiento, antes de copiarla a bodegas.web.
  web_propuesta text,
  nota text,
  revisada_en timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.cobertura_bodegas enable row level security;
revoke all on public.cobertura_bodegas from public, anon, authenticated;

insert into public.cobertura_bodegas (bodega_id)
select id from public.bodegas where pais = 'ES'
on conflict do nothing;

-- Bodegas españolas nuevas entran solas en la lista.
create function public.cobertura_bodega_nueva() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.pais = 'ES' then
    insert into public.cobertura_bodegas (bodega_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.cobertura_bodega_nueva() from public, anon, authenticated;

create trigger cobertura_bodega_nueva after insert or update of pais on public.bodegas
  for each row execute function public.cobertura_bodega_nueva();

-- Estado automático:
--   sin_web      no conocemos su web
--   bloqueada    la web nos bloquea o prohíbe el rastreo (nunca se elude)
--   sin_rastrear tiene web pero el crawler aún no la ha visitado
--   sin_datos    visitada, pero no sale ni un vino ni enoturismo
--   solo_vinos / solo_enoturismo / con_datos
create or replace view public.cobertura_bodegas_estado with (security_invoker = true) as
with fuente as (
  select distinct on (r.entidad_id) r.entidad_id as bodega_id, r.fuente_id
  from public.registros_fuente r
  join public.fuentes fw on fw.id = r.fuente_id and fw.tipo = 'bodega' and fw.slug <> 'webs-bodegas'
  where r.entidad_tipo = 'bodega' and r.estado_emparejamiento = 'emparejado'
  order by r.entidad_id, r.updated_at desc
), dominio as (
  -- Webs que nunca dieron ficha de bodega (bloqueadas, caídas): la fuente se busca por dominio.
  select f.id, lower(regexp_replace(f.url_base, '^https?://(www\d*\.)?([^/:]+).*$', '\2')) as dominio
  from public.fuentes f where f.tipo = 'bodega' and f.url_base is not null
), datos as (
  select r.fuente_id,
    count(*) filter (where r.entidad_tipo = 'anada' and r.estado_emparejamiento = 'emparejado') as fichas_vino,
    count(*) filter (where r.entidad_tipo = 'servicio_bodega' and r.estado_emparejamiento = 'emparejado') as enoturismo,
    count(*) filter (where r.estado_emparejamiento = 'revision') as en_revision
  from public.registros_fuente r
  group by r.fuente_id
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
left join datos x on x.fuente_id = fu.id;

revoke all on public.cobertura_bodegas_estado from public, anon, authenticated;
