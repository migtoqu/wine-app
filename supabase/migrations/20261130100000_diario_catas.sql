-- Diario de catas (SCOPE Fase 3): registro de las catas del usuario.
--
-- Una cata tiene fecha, lugar y unas notas generales; participan una o varias
-- bodegas (cata_bodegas) y se prueban vinos (cata_vinos) con un comentario y
-- una valoración opcional de 1 a 5. Igual que en Mi cava, vinos y bodegas
-- pueden no estar en el catálogo: el nombre se guarda siempre como texto y el
-- enlace (vino_id, anada_id, bodega_id) es opcional y sobrevive con set null.
--
-- Los comentarios de cada vino se ven en su ficha como «Notas de la cata».
--
-- RLS de solo-propietario: las filas hijas se protegen a través de su cata.
-- El guardado va por la RPC guardar_cata (security invoker, una transacción).

create table public.catas (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  fecha       date not null,
  titulo      text,
  lugar       text,
  notas       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint catas_fecha_check  check (fecha between date '1900-01-01' and date '2200-12-31'),
  constraint catas_titulo_check check (char_length(titulo) <= 120),
  constraint catas_lugar_check  check (char_length(lugar) <= 200),
  constraint catas_notas_check  check (char_length(notas) <= 5000)
);

create index catas_usuario_id_fecha_idx on public.catas (usuario_id, fecha desc);

create trigger set_updated_at before update on public.catas
  for each row execute function public.set_updated_at();

create table public.cata_bodegas (
  id         uuid primary key default gen_random_uuid(),
  cata_id    uuid not null references public.catas (id) on delete cascade,
  bodega_id  uuid references public.bodegas (id) on delete set null,
  nombre     text not null,
  orden      smallint not null default 0,
  constraint cata_bodegas_nombre_check check (btrim(nombre) <> '' and char_length(nombre) <= 200)
);

create index cata_bodegas_cata_id_idx on public.cata_bodegas (cata_id, orden);
create index cata_bodegas_bodega_id_idx on public.cata_bodegas (bodega_id) where bodega_id is not null;

create table public.cata_vinos (
  id             uuid primary key default gen_random_uuid(),
  cata_id        uuid not null references public.catas (id) on delete cascade,
  vino_id        uuid references public.vinos (id) on delete set null,
  anada_id       uuid references public.anadas (id) on delete set null,
  bodega_id      uuid references public.bodegas (id) on delete set null,
  nombre         text not null,
  bodega_nombre  text,
  anio           smallint,
  comentario     text,
  valoracion     smallint,
  orden          smallint not null default 0,
  constraint cata_vinos_nombre_check     check (btrim(nombre) <> '' and char_length(nombre) <= 200),
  constraint cata_vinos_bodega_check     check (char_length(bodega_nombre) <= 200),
  constraint cata_vinos_anio_check       check (anio between 1800 and 2200),
  constraint cata_vinos_comentario_check check (char_length(comentario) <= 2000),
  constraint cata_vinos_valoracion_check check (valoracion between 1 and 5)
);

create index cata_vinos_cata_id_idx on public.cata_vinos (cata_id, orden);
create index cata_vinos_vino_id_idx on public.cata_vinos (vino_id) where vino_id is not null;
create index cata_vinos_anada_id_idx on public.cata_vinos (anada_id) where anada_id is not null;
create index cata_vinos_bodega_id_idx on public.cata_vinos (bodega_id) where bodega_id is not null;

-- Con vino enlazado, la bodega es la del vino y la añada se busca por año.
create or replace function public._cata_vino_enlaces()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.vino_id is not null then
    select v.bodega_id into new.bodega_id from public.vinos v where v.id = new.vino_id;
    if new.anada_id is null and new.anio is not null then
      select a.id into new.anada_id from public.anadas a
       where a.vino_id = new.vino_id and a.anio = new.anio
       limit 1;
    end if;
  else
    new.anada_id := null;
  end if;
  return new;
end
$$;

revoke execute on function public._cata_vino_enlaces() from public, anon, authenticated;

create trigger cata_vino_enlaces before insert or update of vino_id, anada_id, anio on public.cata_vinos
  for each row execute function public._cata_vino_enlaces();

-- =====================================================================
-- RLS
-- =====================================================================

alter table public.catas enable row level security;
alter table public.cata_bodegas enable row level security;
alter table public.cata_vinos enable row level security;

revoke all on public.catas, public.cata_bodegas, public.cata_vinos from anon, authenticated;
grant select, insert, update, delete on public.catas, public.cata_bodegas, public.cata_vinos to authenticated;

create policy "propia lee" on public.catas
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "propia inserta" on public.catas
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "propia actualiza" on public.catas
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "propia borra" on public.catas
  for delete to authenticated using (usuario_id = (select auth.uid()));

create policy "de su cata" on public.cata_bodegas
  for all to authenticated
  using (exists (select 1 from public.catas c where c.id = cata_id and c.usuario_id = (select auth.uid())))
  with check (exists (select 1 from public.catas c where c.id = cata_id and c.usuario_id = (select auth.uid())));

create policy "de su cata" on public.cata_vinos
  for all to authenticated
  using (exists (select 1 from public.catas c where c.id = cata_id and c.usuario_id = (select auth.uid())))
  with check (exists (select 1 from public.catas c where c.id = cata_id and c.usuario_id = (select auth.uid())));

-- =====================================================================
-- Guardar una cata entera (alta o edición) en una transacción
-- =====================================================================
-- p_bodegas: [{bodega_id, nombre}]; p_vinos: [{vino_id, nombre, bodega_nombre,
-- bodega_id, anio, comentario, valoracion}]. En edición se reemplazan las
-- filas hijas. Security invoker: la RLS decide qué se puede tocar.

create or replace function public.guardar_cata(
  p_id       uuid,
  p_fecha    date,
  p_titulo   text,
  p_lugar    text,
  p_notas    text,
  p_bodegas  jsonb,
  p_vinos    jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if jsonb_typeof(coalesce(p_bodegas, '[]')) <> 'array' or jsonb_typeof(coalesce(p_vinos, '[]')) <> 'array' then
    raise exception 'formato_invalido' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.catas (fecha, titulo, lugar, notas)
    values (p_fecha, p_titulo, p_lugar, p_notas)
    returning id into v_id;
  else
    update public.catas set fecha = p_fecha, titulo = p_titulo, lugar = p_lugar, notas = p_notas
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'no_encontrada' using errcode = 'P0002';
    end if;
    delete from public.cata_bodegas where cata_id = v_id;
    delete from public.cata_vinos where cata_id = v_id;
  end if;

  insert into public.cata_bodegas (cata_id, bodega_id, nombre, orden)
  select v_id, b.bodega_id, b.nombre, (b.ord - 1)::smallint
    from jsonb_to_recordset(coalesce(p_bodegas, '[]')) with ordinality
         as b(bodega_id uuid, nombre text, ord bigint);

  insert into public.cata_vinos (cata_id, vino_id, bodega_id, nombre, bodega_nombre, anio, comentario, valoracion, orden)
  select v_id, x.vino_id, x.bodega_id, x.nombre, x.bodega_nombre, x.anio, x.comentario, x.valoracion, (x.ord - 1)::smallint
    from jsonb_to_recordset(coalesce(p_vinos, '[]')) with ordinality
         as x(vino_id uuid, bodega_id uuid, nombre text, bodega_nombre text, anio smallint,
              comentario text, valoracion smallint, ord bigint);

  return v_id;
end
$$;

revoke execute on function public.guardar_cata(uuid, date, text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.guardar_cata(uuid, date, text, text, text, jsonb, jsonb) to authenticated;

-- =====================================================================
-- Fusión: las catas también pasan al vino/añada/bodega que queda
-- =====================================================================
-- Igual que en 20261127140000_cava_bodega.sql, más las catas al final.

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
