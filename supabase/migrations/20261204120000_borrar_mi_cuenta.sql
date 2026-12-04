-- RGPD: el usuario borra su propia cuenta (Fase 3).
--
-- Borra la fila de auth.users: en cascada se van su perfil, preferencias,
-- favoritos, notas, cava, catas y valoraciones. Las referencias de auditoría
-- (invitaciones creadas, supresiones, decisiones de revisión) quedan con el
-- usuario a null. También se borra la invitación que usó, que guarda su email.
-- Las fotos de Mi cava (Storage) las borra antes la Server Action con la API de
-- Storage: Supabase no deja borrar storage.objects desde SQL.
--
-- No deja borrar al último administrador (se quedaría la app sin admin).

create or replace function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'sin_sesion: hace falta iniciar sesión' using errcode = '42501';
  end if;
  if exists (select 1 from public.perfiles p where p.id = v_uid and p.rol = 'admin')
     and not exists (select 1 from public.perfiles p where p.id <> v_uid and p.rol = 'admin') then
    raise exception 'ultimo_admin: eres el único administrador' using errcode = 'P0001';
  end if;

  delete from public.invitaciones where usada_por = v_uid;
  delete from auth.users where id = v_uid;
end
$$;

revoke execute on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;
