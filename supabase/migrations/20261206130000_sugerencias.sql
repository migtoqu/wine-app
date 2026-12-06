-- Sugerencias de los usuarios (Fase 3): correcciones de una ficha de vino o de
-- bodega, y vinos o bodegas que faltan. El admin las modera en /admin/sugerencias.
--
-- RLS: cada usuario ve las suyas y puede retirarlas mientras estén pendientes;
-- el admin ve todas y es el único que las acepta o rechaza (con respuesta).
-- Las fichas se enlazan con set null: si se borra o funde la ficha, la
-- sugerencia queda con el nombre que tenía.

create table public.sugerencias (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo          text not null,
  -- Qué parte de la ficha corrige (solo en correcciones).
  campo         text,
  vino_id       uuid references public.vinos (id) on delete set null,
  bodega_id     uuid references public.bodegas (id) on delete set null,
  -- Nombre de la ficha corregida o del vino/bodega propuesto.
  nombre        text,
  -- Bodega del vino propuesto (texto libre).
  bodega_nombre text,
  url           text,
  texto         text not null,
  estado        text not null default 'pendiente',
  respuesta     text,
  revisada_por  uuid references auth.users (id) on delete set null,
  revisada_en   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint sugerencias_tipo_check check (tipo in ('correccion', 'vino_nuevo', 'bodega_nueva')),
  constraint sugerencias_campo_check check (
    campo in ('nombre', 'tipo', 'denominacion', 'uvas', 'anadas', 'precio', 'contacto',
              'ubicacion', 'enoturismo', 'imagen', 'otro')
  ),
  constraint sugerencias_campo_tipo_check check ((tipo = 'correccion') = (campo is not null)),
  constraint sugerencias_nuevo_nombre_check check (tipo = 'correccion' or nombre is not null),
  constraint sugerencias_nombre_check check (btrim(nombre) <> '' and char_length(nombre) <= 200),
  constraint sugerencias_bodega_nombre_check check (char_length(bodega_nombre) <= 200),
  constraint sugerencias_url_check check (url ~* '^https?://' and char_length(url) <= 500),
  constraint sugerencias_texto_check check (btrim(texto) <> '' and char_length(texto) <= 2000),
  constraint sugerencias_estado_check check (estado in ('pendiente', 'aceptada', 'rechazada')),
  constraint sugerencias_respuesta_check check (char_length(respuesta) <= 1000)
);

create index sugerencias_estado_created_at_idx on public.sugerencias (estado, created_at desc);
create index sugerencias_usuario_id_created_at_idx on public.sugerencias (usuario_id, created_at desc);
create index sugerencias_vino_id_idx on public.sugerencias (vino_id) where vino_id is not null;
create index sugerencias_bodega_id_idx on public.sugerencias (bodega_id) where bodega_id is not null;
create index sugerencias_revisada_por_idx on public.sugerencias (revisada_por) where revisada_por is not null;

create trigger set_updated_at before update on public.sugerencias
  for each row execute function public.set_updated_at();

-- Freno al spam: como mucho 30 pendientes por usuario.
create or replace function public.limitar_sugerencias()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.sugerencias s
      where s.usuario_id = new.usuario_id and s.estado = 'pendiente') >= 30 then
    raise exception 'demasiadas sugerencias pendientes' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_sugerencias() from public, anon, authenticated;

create trigger limitar_sugerencias before insert on public.sugerencias
  for each row execute function public.limitar_sugerencias();

alter table public.sugerencias enable row level security;
revoke all on public.sugerencias from anon, authenticated;
grant select, delete on public.sugerencias to authenticated;
grant insert (tipo, campo, vino_id, bodega_id, nombre, bodega_nombre, url, texto)
  on public.sugerencias to authenticated;
grant update (estado, respuesta, revisada_por, revisada_en) on public.sugerencias to authenticated;

create policy "propia o admin lee" on public.sugerencias
  for select to authenticated
  using (usuario_id = (select auth.uid()) or (select public.is_admin()));
create policy "propia inserta" on public.sugerencias
  for insert to authenticated
  with check (usuario_id = (select auth.uid()));
create policy "admin modera" on public.sugerencias
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "propia pendiente o admin borra" on public.sugerencias
  for delete to authenticated
  using ((usuario_id = (select auth.uid()) and estado = 'pendiente') or (select public.is_admin()));
