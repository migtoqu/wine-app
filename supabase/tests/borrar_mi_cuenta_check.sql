-- Comprobación de borrar_mi_cuenta (migración 20261204120000). Autocontenido, con rollback.

begin;

insert into public.invitaciones (email, rol) values
  ('rgpd-a@example.test', 'user'),
  ('rgpd-admin@example.test', 'admin');

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'rgpd-a@example.test'),
  ('00000000-0000-4000-8000-0000000000d2', 'rgpd-admin@example.test');

insert into public.bodegas (id, nombre, slug) values
  ('40000000-0000-4000-8000-0000000000d1', 'Bodega RGPD', 'rgpd-bodega');
insert into public.vinos (id, bodega_id, nombre, slug, tipo) values
  ('60000000-0000-4000-8000-0000000000d1', '40000000-0000-4000-8000-0000000000d1', 'Vino RGPD', 'rgpd-vino', 'tinto');

insert into public.favoritos (usuario_id, vino_id) values
  ('00000000-0000-4000-8000-0000000000d1', '60000000-0000-4000-8000-0000000000d1');
insert into public.notas (usuario_id, vino_id, texto) values
  ('00000000-0000-4000-8000-0000000000d1', '60000000-0000-4000-8000-0000000000d1', 'nota');
insert into public.valoraciones (usuario_id, vino_id, puntuacion) values
  ('00000000-0000-4000-8000-0000000000d1', '60000000-0000-4000-8000-0000000000d1', 4);

do $$
begin
  if has_function_privilege('anon', 'public.borrar_mi_cuenta()', 'execute') then
    raise exception 'FALLO: anon puede ejecutar borrar_mi_cuenta';
  end if;
end
$$;

-- Si el admin de prueba es el único admin, no puede borrarse.
update public.perfiles set rol = 'user' where rol = 'admin' and id <> '00000000-0000-4000-8000-0000000000d2';

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-0000000000d2", "role": "authenticated"}';
do $$
begin
  begin
    perform public.borrar_mi_cuenta();
    raise exception 'FALLO: el último admin se ha borrado';
  exception when raise_exception then
    if sqlerrm not like 'ultimo_admin%' then raise; end if;
  end;
end
$$;

-- El usuario normal sí, con todo lo suyo.
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-0000000000d1", "role": "authenticated"}';
select public.borrar_mi_cuenta();

reset role;
do $$
begin
  if exists (select 1 from auth.users where id = '00000000-0000-4000-8000-0000000000d1') then
    raise exception 'FALLO: el usuario sigue en auth.users';
  end if;
  if exists (select 1 from public.perfiles where id = '00000000-0000-4000-8000-0000000000d1')
     or exists (select 1 from public.favoritos where usuario_id = '00000000-0000-4000-8000-0000000000d1')
     or exists (select 1 from public.notas where usuario_id = '00000000-0000-4000-8000-0000000000d1')
     or exists (select 1 from public.valoraciones where usuario_id = '00000000-0000-4000-8000-0000000000d1') then
    raise exception 'FALLO: quedan datos del usuario borrado';
  end if;
  if exists (select 1 from public.invitaciones where email = 'rgpd-a@example.test') then
    raise exception 'FALLO: queda la invitación con su email';
  end if;
  if not exists (select 1 from auth.users where id = '00000000-0000-4000-8000-0000000000d2') then
    raise exception 'FALLO: se ha borrado otro usuario';
  end if;
end
$$;

select 'borrar_mi_cuenta_check OK' as resultado;

rollback;
