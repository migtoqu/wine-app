-- Listas personalizadas de vinos (Fase 3) y enlace para compartirlas.
--
-- Cada usuario crea, renombra, ordena y borra sus listas (RLS: solo las suyas).
-- Compartir = generar un token aleatorio; quien tenga el enlace /lista/<token>
-- ve la lista (solo lectura) a través de lista_compartida(), sin sesión. Dejar
-- de compartir pone el token a null y el enlace deja de funcionar; volver a
-- compartir genera otro distinto.

create table public.listas (
  id               uuid primary key default gen_random_uuid(),
  usuario_id       uuid not null references auth.users (id) on delete cascade,
  nombre           text not null,
  descripcion      text,
  token_compartir  text unique,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint listas_nombre_check check (btrim(nombre) <> '' and char_length(nombre) <= 100),
  constraint listas_descripcion_check check (descripcion is null or char_length(descripcion) <= 1000),
  constraint listas_token_check check (token_compartir is null or token_compartir ~ '^[A-Za-z0-9_-]{20,64}$')
);

create index listas_usuario_id_updated_at_idx on public.listas (usuario_id, updated_at desc);

create trigger set_updated_at before update on public.listas
  for each row execute function public.set_updated_at();

create table public.lista_vinos (
  lista_id    uuid not null references public.listas (id) on delete cascade,
  vino_id     uuid not null references public.vinos (id) on delete cascade,
  orden       integer not null default 0,
  created_at  timestamptz not null default now(),
  primary key (lista_id, vino_id)
);

create index lista_vinos_vino_id_idx on public.lista_vinos (vino_id);

-- Tocar los vinos de una lista la marca como actualizada (para ordenar «recientes»).
-- security definer: el usuario no tiene permiso de update sobre updated_at.
create or replace function public.lista_tocar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.listas set updated_at = now() where id = coalesce(new.lista_id, old.lista_id);
  return null;
end
$$;

revoke execute on function public.lista_tocar() from public, anon, authenticated;

create trigger lista_vinos_tocar after insert or delete or update on public.lista_vinos
  for each row execute function public.lista_tocar();

alter table public.listas enable row level security;
alter table public.lista_vinos enable row level security;
revoke all on public.listas, public.lista_vinos from anon, authenticated;
grant select, insert, delete on public.listas to authenticated;
grant update (nombre, descripcion, token_compartir) on public.listas to authenticated;
grant select, insert, delete on public.lista_vinos to authenticated;
grant update (orden) on public.lista_vinos to authenticated;

create policy "propia lee" on public.listas
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "propia inserta" on public.listas
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "propia actualiza" on public.listas
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "propia borra" on public.listas
  for delete to authenticated using (usuario_id = (select auth.uid()));

-- Vinos de listas propias (la dueña se comprueba en la lista).
create policy "de lista propia" on public.lista_vinos
  for all to authenticated
  using (exists (select 1 from public.listas l where l.id = lista_id and l.usuario_id = (select auth.uid())))
  with check (exists (select 1 from public.listas l where l.id = lista_id and l.usuario_id = (select auth.uid())));

-- Token nuevo para compartir (o null para dejar de compartir). Devuelve el token.
create or replace function public.compartir_lista(p_lista uuid, p_compartir boolean)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_token text;
begin
  if p_compartir then
    v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  end if;
  update public.listas set token_compartir = v_token where id = p_lista;
  if not found then
    raise exception 'no_encontrada' using errcode = 'P0002';
  end if;
  return v_token;
end
$$;
revoke execute on function public.compartir_lista(uuid, boolean) from public, anon;
grant execute on function public.compartir_lista(uuid, boolean) to authenticated;

-- Vista pública de una lista compartida: nombre, descripción, nombre de pila
-- de quien la comparte y sus vinos. Nada más (ni ids de usuario ni emails).
create or replace function public.lista_compartida(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'nombre', l.nombre,
    'descripcion', l.descripcion,
    'autor', p.nombre,
    'updated_at', l.updated_at,
    'vinos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', v.slug, 'nombre', v.nombre, 'tipo', v.tipo, 'crianza', v.crianza,
        'bodega', b.nombre, 'denominacion', d.nombre
      ) order by lv.orden, lv.created_at)
      from public.lista_vinos lv
      join public.vinos v on v.id = lv.vino_id
      join public.bodegas b on b.id = v.bodega_id
      left join public.denominaciones d on d.id = v.denominacion_id
      where lv.lista_id = l.id
    ), '[]'::jsonb)
  )
  from public.listas l
  left join public.perfiles p on p.id = l.usuario_id
  where p_token ~ '^[A-Za-z0-9_-]{20,64}$' and l.token_compartir = p_token;
$$;
revoke execute on function public.lista_compartida(text) from public;
grant execute on function public.lista_compartida(text) to anon, authenticated;

-- Fusión de vinos: los de las listas pasan al superviviente (sin duplicar).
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

    delete from public.lista_vinos o where o.vino_id = p_origen
      and exists (select 1 from public.lista_vinos x where x.lista_id = o.lista_id and x.vino_id = p_destino);
    update public.lista_vinos set vino_id = p_destino where vino_id = p_origen;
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

