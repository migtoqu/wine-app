-- Revocar cuentas desde /admin/usuarios.
--
-- * perfiles.protegida: cuenta que nadie puede revocar ni dejar sin rol admin
--   (la del dueño de la app). Solo se marca desde SQL (postgres/service_role):
--   la API no puede ponerla ni quitarla. Qué cuenta es no se guarda aquí (el
--   repositorio es público): se marcó en producción con
--     update public.perfiles set protegida = true, rol = 'admin' where id = '…';
-- * proteger_cuenta_protegida(): impide borrar el perfil protegido (y con él el
--   borrado de su auth.users, que llega en cascada) y quitarle el rol admin.
-- * admin_revocar_cuenta(): borra la cuenta de otro usuario igual que
--   borrar_mi_cuenta() (en cascada, todo lo suyo; también la invitación que
--   usó, así que para volver necesita una nueva). Nunca la propia ni la
--   protegida; el último admin lo sigue guardando proteger_ultimo_admin.
-- * Storage: el admin puede listar y borrar las fotos de Mi cava de cualquiera,
--   que la Server Action borra antes (desde SQL no se puede).

alter table public.perfiles
  add column protegida boolean not null default false;

comment on column public.perfiles.protegida is
  'Cuenta irrevocable y siempre admin. Solo se cambia desde SQL, nunca por la API.';

create or replace function public.proteger_cuenta_protegida()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and tg_op in ('INSERT', 'UPDATE')
     and new.protegida is distinct from (case when tg_op = 'UPDATE' then old.protegida else false end) then
    raise exception 'cuenta_protegida: no se puede cambiar desde la app' using errcode = '42501';
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.protegida then
    if tg_op = 'DELETE' then
      raise exception 'cuenta_protegida: esta cuenta no se puede borrar' using errcode = 'P0001';
    end if;
    if new.rol is distinct from 'admin' then
      raise exception 'cuenta_protegida: esta cuenta siempre es admin' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

revoke execute on function public.proteger_cuenta_protegida() from public, anon, authenticated;

create trigger proteger_cuenta_protegida
  before insert or update or delete on public.perfiles
  for each row execute function public.proteger_cuenta_protegida();

-- =====================================================================
-- Revocar
-- =====================================================================

create or replace function public.admin_revocar_cuenta(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_protegida boolean;
begin
  if not public.is_admin() then
    raise exception 'solo_admin: hace falta el rol admin' using errcode = '42501';
  end if;
  if p_id = (select auth.uid()) then
    raise exception 'propia_cuenta: usa «Borrar mi cuenta» en Ajustes' using errcode = 'P0001';
  end if;
  select p.protegida into v_protegida from public.perfiles p where p.id = p_id;
  if not found then
    raise exception 'no_existe: esa cuenta no existe' using errcode = 'P0002';
  end if;
  if v_protegida then
    raise exception 'cuenta_protegida: esta cuenta no se puede borrar' using errcode = 'P0001';
  end if;

  delete from public.invitaciones where usada_por = p_id;
  delete from auth.users where id = p_id;
end
$$;

revoke execute on function public.admin_revocar_cuenta(uuid) from public, anon;
grant execute on function public.admin_revocar_cuenta(uuid) to authenticated;

-- El listado de usuarios devuelve también si la cuenta está protegida.
drop function public.admin_listar_usuarios();

create function public.admin_listar_usuarios()
returns table (
  id               uuid,
  email            text,
  nombre           text,
  rol              public.rol_usuario,
  protegida        boolean,
  created_at       timestamptz,
  last_sign_in_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'solo_admin: hace falta el rol admin' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.nombre, p.rol, p.protegida, p.created_at, u.last_sign_in_at
    from public.perfiles p
    join auth.users u on u.id = p.id
    order by p.created_at, p.id;
end
$$;

revoke execute on function public.admin_listar_usuarios() from public, anon;
grant execute on function public.admin_listar_usuarios() to authenticated;

-- =====================================================================
-- Fotos de Mi cava: el admin las borra al revocar
-- =====================================================================

create policy "cava fotos admin lee" on storage.objects
  for select to authenticated
  using (bucket_id = 'cava-fotos' and (select public.is_admin()));
create policy "cava fotos admin borra" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cava-fotos' and (select public.is_admin()));
