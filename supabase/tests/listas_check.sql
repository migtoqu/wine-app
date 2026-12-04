-- Comprobación de listas y enlace compartido (migración 20261204130000_listas).
-- Autocontenido, con rollback. Cualquier fallo lanza "FALLO…".

begin;

insert into public.invitaciones (email, rol) values
  ('lis-a@example.test', 'user'),
  ('lis-b@example.test', 'user');
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000f1', 'lis-a@example.test'),
  ('00000000-0000-4000-8000-0000000000f2', 'lis-b@example.test');
update public.perfiles set nombre = 'Ana' where id = '00000000-0000-4000-8000-0000000000f1';

insert into public.bodegas (id, nombre, slug) values
  ('40000000-0000-4000-8000-0000000000f1', 'Bodega Lis', 'lis-bodega');
insert into public.vinos (id, bodega_id, nombre, slug, tipo) values
  ('60000000-0000-4000-8000-0000000000f1', '40000000-0000-4000-8000-0000000000f1', 'Vino Lis 1', 'lis-vino-1', 'tinto'),
  ('60000000-0000-4000-8000-0000000000f2', '40000000-0000-4000-8000-0000000000f1', 'Vino Lis 2', 'lis-vino-2', 'blanco');

-- A crea una lista con dos vinos y la comparte.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-0000000000f1", "role": "authenticated"}';
insert into public.listas (id, usuario_id, nombre) values
  ('90000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f1', 'Para Navidad');
insert into public.lista_vinos (lista_id, vino_id, orden) values
  ('90000000-0000-4000-8000-0000000000f1', '60000000-0000-4000-8000-0000000000f2', 0),
  ('90000000-0000-4000-8000-0000000000f1', '60000000-0000-4000-8000-0000000000f1', 1);
update public.lista_vinos set orden = 5 where vino_id = '60000000-0000-4000-8000-0000000000f2';
select set_config('test.token', public.compartir_lista('90000000-0000-4000-8000-0000000000f1', true), true);

-- B no ve ni toca la lista de A.
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-0000000000f2", "role": "authenticated"}';
do $$
begin
  if exists (select 1 from public.listas) or exists (select 1 from public.lista_vinos) then
    raise exception 'FALLO: B ve listas ajenas';
  end if;
  begin
    insert into public.lista_vinos (lista_id, vino_id) values
      ('90000000-0000-4000-8000-0000000000f1', '60000000-0000-4000-8000-0000000000f1');
    raise exception 'FALLO: B añadió a una lista ajena';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.compartir_lista('90000000-0000-4000-8000-0000000000f1', false);
    raise exception 'FALLO: B dejó de compartir una lista ajena';
  exception when no_data_found then null;
  end;
end
$$;

-- Cualquiera con el enlace (anon) ve la lista, en orden; con un token falso, nada.
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
do $$
declare
  j jsonb := public.lista_compartida(current_setting('test.token'));
begin
  if j is null or j->>'nombre' <> 'Para Navidad' or j->>'autor' <> 'Ana' then
    raise exception 'FALLO: lista compartida %', j;
  end if;
  if jsonb_array_length(j->'vinos') <> 2 or j->'vinos'->0->>'slug' <> 'lis-vino-1' then
    raise exception 'FALLO: vinos u orden de la lista compartida: %', j->'vinos';
  end if;
  if j ? 'usuario_id' or j::text like '%lis-a@example%' then
    raise exception 'FALLO: la lista compartida expone datos del usuario';
  end if;
  if public.lista_compartida('AAAAAAAAAAAAAAAAAAAAAAAA') is not null
     or public.lista_compartida('x') is not null then
    raise exception 'FALLO: un token falso devuelve una lista';
  end if;
  if has_table_privilege('anon', 'public.listas', 'select') then
    raise exception 'FALLO: anon lee la tabla listas';
  end if;
end
$$;

-- A deja de compartir: el enlace viejo deja de funcionar.
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-0000000000f1", "role": "authenticated"}';
do $$
begin
  if public.compartir_lista('90000000-0000-4000-8000-0000000000f1', false) is not null then
    raise exception 'FALLO: dejar de compartir devuelve un token';
  end if;
  if public.lista_compartida(current_setting('test.token')) is not null then
    raise exception 'FALLO: el enlace revocado sigue funcionando';
  end if;
end
$$;

reset role;
-- Borrar un vino lo saca de las listas; borrar el usuario se lleva sus listas.
delete from public.vinos where id = '60000000-0000-4000-8000-0000000000f1';
do $$
begin
  if (select count(*) from public.lista_vinos where lista_id = '90000000-0000-4000-8000-0000000000f1') <> 1 then
    raise exception 'FALLO: el vino borrado sigue en la lista';
  end if;
end
$$;
delete from auth.users where id = '00000000-0000-4000-8000-0000000000f1';
do $$
begin
  if exists (select 1 from public.listas where id = '90000000-0000-4000-8000-0000000000f1') then
    raise exception 'FALLO: quedan listas de un usuario borrado';
  end if;
end
$$;

select 'listas_check OK' as resultado;

rollback;
