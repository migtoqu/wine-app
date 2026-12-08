-- Analítica de clics y visitas, agregada por día y SIN datos personales: no se guarda
-- IP, usuario, user agent ni referer; solo «este día, este tipo de acción, esta entidad:
-- N veces». Sirve para enseñar números a las bodegas (patrocinio, recomendaciones).
--
-- tipo: tienda (clic a una oferta; entidad = tienda), web_bodega (clic a su web),
-- reserva (clic a reservar un servicio de enoturismo; entidad = servicio),
-- ficha_vino y ficha_bodega (visitas a la ficha).

create table public.metricas_clics (
  dia date not null,
  tipo text not null check (tipo in ('tienda', 'web_bodega', 'reserva', 'ficha_vino', 'ficha_bodega')),
  entidad_id uuid not null,
  bodega_id uuid,
  tienda_id uuid,
  veces integer not null default 0,
  primary key (dia, tipo, entidad_id)
);

create index metricas_clics_bodega on public.metricas_clics (bodega_id, dia desc);
create index metricas_clics_tipo_dia on public.metricas_clics (tipo, dia desc);

alter table public.metricas_clics enable row level security;
create policy "admin lee metricas" on public.metricas_clics
  for select to authenticated using ((select public.is_admin()));

-- Única vía de escritura. Recibe el tipo y un id (de la oferta, para «tienda»; de la
-- bodega, el vino o el servicio en el resto) y resuelve el resto en el servidor, así que un
-- id inventado no crea nada. Nunca lanza: si algo no cuadra, no cuenta.
create or replace function public.registrar_clic(p_tipo text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _entidad uuid;
  _bodega uuid;
  _tienda uuid;
  _dia date := (now() at time zone 'Europe/Madrid')::date;
begin
  if p_id is null or p_tipo not in ('tienda', 'web_bodega', 'reserva', 'ficha_vino', 'ficha_bodega') then
    return;
  end if;

  if p_tipo = 'tienda' then
    select o.tienda_id, v.bodega_id into _tienda, _bodega
      from public.ofertas o join public.vinos v on v.id = o.vino_id
     where o.id = p_id;
    _entidad := _tienda;
  elsif p_tipo = 'reserva' then
    select s.id, s.bodega_id into _entidad, _bodega from public.servicios_bodega s where s.id = p_id;
  elsif p_tipo = 'ficha_vino' then
    select v.id, v.bodega_id into _entidad, _bodega from public.vinos v where v.id = p_id;
  else
    select b.id, b.id into _entidad, _bodega from public.bodegas b where b.id = p_id;
  end if;
  if _entidad is null then
    return;
  end if;

  -- Frenos ante una avalancha: máximo 20.000 filas nuevas al día y 100.000 cuentas por fila.
  if not exists (
    select 1 from public.metricas_clics where dia = _dia and tipo = p_tipo and entidad_id = _entidad
  ) and (select count(*) from public.metricas_clics where dia = _dia) >= 20000 then
    return;
  end if;

  insert into public.metricas_clics (dia, tipo, entidad_id, bodega_id, tienda_id, veces)
  values (_dia, p_tipo, _entidad, _bodega, _tienda, 1)
  on conflict (dia, tipo, entidad_id) do update
    set veces = least(public.metricas_clics.veces + 1, 100000);
end;
$$;

revoke execute on function public.registrar_clic(text, uuid) from public;
grant execute on function public.registrar_clic(text, uuid) to anon, authenticated, service_role;

-- Lectura agregada para el panel (solo admin). p_bodega null = toda la web.
create or replace function public.analitica_resumen(p_dias integer default 30, p_bodega uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _desde date := (now() at time zone 'Europe/Madrid')::date - (greatest(1, least(coalesce(p_dias, 30), 365)) - 1);
  _res jsonb;
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'por_dia', coalesce((
      select jsonb_agg(jsonb_build_object('dia', dia, 'tipo', tipo, 'veces', veces) order by dia)
        from (
          select dia, tipo, sum(veces)::int as veces
            from public.metricas_clics
           where dia >= _desde and (p_bodega is null or bodega_id = p_bodega)
           group by dia, tipo
        ) d
    ), '[]'::jsonb),
    'top_tiendas', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'veces', veces) order by veces desc)
        from (
          select m.entidad_id as id, coalesce(t.nombre, '—') as nombre, sum(m.veces)::int as veces
            from public.metricas_clics m left join public.tiendas t on t.id = m.entidad_id
           where m.tipo = 'tienda' and m.dia >= _desde and (p_bodega is null or m.bodega_id = p_bodega)
           group by m.entidad_id, t.nombre order by 3 desc limit 10
        ) x
    ), '[]'::jsonb),
    'top_bodegas', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'clics', clics, 'visitas', visitas)
                       order by clics + visitas desc)
        from (
          select m.bodega_id as id, coalesce(b.nombre, '—') as nombre,
                 coalesce(sum(m.veces) filter (where m.tipo in ('tienda', 'web_bodega', 'reserva')), 0)::int as clics,
                 coalesce(sum(m.veces) filter (where m.tipo in ('ficha_vino', 'ficha_bodega')), 0)::int as visitas
            from public.metricas_clics m left join public.bodegas b on b.id = m.bodega_id
           where m.bodega_id is not null and m.dia >= _desde and (p_bodega is null or m.bodega_id = p_bodega)
           group by m.bodega_id, b.nombre order by sum(m.veces) desc limit 10
        ) x
    ), '[]'::jsonb),
    'top_vinos', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'slug', slug, 'veces', veces) order by veces desc)
        from (
          select m.entidad_id as id, coalesce(v.nombre, '—') as nombre, v.slug, sum(m.veces)::int as veces
            from public.metricas_clics m left join public.vinos v on v.id = m.entidad_id
           where m.tipo = 'ficha_vino' and m.dia >= _desde and (p_bodega is null or m.bodega_id = p_bodega)
           group by m.entidad_id, v.nombre, v.slug order by 4 desc limit 10
        ) x
    ), '[]'::jsonb)
  ) into _res;
  return _res;
end;
$$;

revoke execute on function public.analitica_resumen(integer, uuid) from public, anon;
grant execute on function public.analitica_resumen(integer, uuid) to authenticated;
