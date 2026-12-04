-- Valoraciones 1–5 de vinos (Fase 3) y media de la comunidad.
--
-- Una valoración por usuario y vino. RLS: cada usuario solo ve y toca la suya;
-- la media sale de valoracion_comunidad (security definer, solo agregados).

create table public.valoraciones (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references auth.users (id) on delete cascade,
  vino_id     uuid not null references public.vinos (id) on delete cascade,
  puntuacion  smallint not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint valoraciones_puntuacion_check check (puntuacion between 1 and 5),
  constraint valoraciones_usuario_vino_key unique (usuario_id, vino_id)
);

create index valoraciones_vino_id_idx on public.valoraciones (vino_id);
create index valoraciones_usuario_id_updated_at_idx on public.valoraciones (usuario_id, updated_at desc);

create trigger set_updated_at before update on public.valoraciones
  for each row execute function public.set_updated_at();

alter table public.valoraciones enable row level security;
revoke all on public.valoraciones from anon, authenticated;
grant select, insert, delete on public.valoraciones to authenticated;
grant update (puntuacion) on public.valoraciones to authenticated;

create policy "propia lee" on public.valoraciones
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "propia inserta" on public.valoraciones
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "propia actualiza" on public.valoraciones
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "propia borra" on public.valoraciones
  for delete to authenticated using (usuario_id = (select auth.uid()));

-- Media y número de valoraciones de un vino. Solo agregados: nunca quién valoró.
create or replace function public.valoracion_comunidad(p_vino uuid)
returns table(media numeric, num integer)
language sql
stable
security definer
set search_path = ''
as $$
  select round(avg(v.puntuacion), 1), count(*)::integer
  from public.valoraciones v
  where v.vino_id = p_vino;
$$;
revoke execute on function public.valoracion_comunidad(uuid) from public, anon;
grant execute on function public.valoracion_comunidad(uuid) to authenticated;

-- Fusión de vinos: las valoraciones siguen al superviviente; si el usuario ya
-- valoró el destino, se queda esa.
create or replace function public._fusion_mover_personales(
  p_tipo     text,  -- 'bodega' | 'vino' | 'anada'
  p_origen   uuid,
  p_destino  uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  col text;
begin
  if not public.is_admin() then
    raise exception 'solo_admin: hace falta el rol admin' using errcode = '42501';
  end if;
  if p_tipo not in ('bodega', 'vino', 'anada') then
    raise exception 'tipo_invalido: %', p_tipo using errcode = '22023';
  end if;
  if p_origen is null or p_destino is null or p_origen = p_destino then
    raise exception 'misma_entidad: origen y destino deben ser distintos' using errcode = '22023';
  end if;
  col := p_tipo || '_id';

  if p_tipo <> 'anada' then
    execute format(
      'delete from public.favoritos f where f.%1$I = $1
         and exists (select 1 from public.favoritos x where x.usuario_id = f.usuario_id and x.%1$I = $2)',
      col) using p_origen, p_destino;
    execute format('update public.favoritos set %1$I = $2 where %1$I = $1', col)
      using p_origen, p_destino;
  end if;

  execute format(
    'update public.notas n set texto = n.texto || E''\n\n———\n\n'' || o.texto, fusionada = true
       from public.notas o
      where n.%1$I = $2 and o.%1$I = $1 and o.usuario_id = n.usuario_id',
    col) using p_origen, p_destino;
  execute format(
    'delete from public.notas o where o.%1$I = $1
       and exists (select 1 from public.notas n where n.usuario_id = o.usuario_id and n.%1$I = $2)',
    col) using p_origen, p_destino;
  execute format('update public.notas set %1$I = $2 where %1$I = $1', col)
    using p_origen, p_destino;

  if p_tipo = 'vino' then
    delete from public.valoraciones o where o.vino_id = p_origen
      and exists (select 1 from public.valoraciones x where x.usuario_id = o.usuario_id and x.vino_id = p_destino);
    update public.valoraciones set vino_id = p_destino where vino_id = p_origen;
  end if;

  -- Cava: sin unicidad, basta con reapuntar los lotes.
  execute format('update public.cava set %1$I = $2 where %1$I = $1', col)
    using p_origen, p_destino;

  -- Catas: tampoco hay unicidad.
  execute format('update public.cata_vinos set %1$I = $2 where %1$I = $1', col)
    using p_origen, p_destino;
  if p_tipo = 'bodega' then
    update public.cata_bodegas set bodega_id = p_destino where bodega_id = p_origen;
  end if;
end
$$;

revoke execute on function public._fusion_mover_personales(text, uuid, uuid) from public, anon;
grant execute on function public._fusion_mover_personales(text, uuid, uuid) to authenticated;

