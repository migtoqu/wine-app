-- Comprobación de valoraciones 1–5 y media de la comunidad
-- (migración 20261204110000_valoraciones). Autocontenido, con rollback.
-- Cualquier fallo lanza una excepción con el prefijo "FALLO".

begin;

insert into public.invitaciones (email, rol) values
  ('val-a@example.test', 'user'),
  ('val-b@example.test', 'user');

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'val-a@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'val-b@example.test');

insert into public.bodegas (id, nombre, slug) values
  ('40000000-0000-4000-8000-0000000000c1', 'Bodega Val', 'val-bodega');

insert into public.vinos (id, bodega_id, nombre, slug, tipo) values
  ('60000000-0000-4000-8000-0000000000c1', '40000000-0000-4000-8000-0000000000c1', 'Vino Val', 'val-vino', 'tinto'),
  ('60000000-0000-4000-8000-0000000000c2', '40000000-0000-4000-8000-0000000000c1', 'Vino Val 2', 'val-vino-2', 'tinto');

do $$
begin
  if has_table_privilege('anon', 'public.valoraciones', 'select') then
    raise exception 'FALLO: anon puede leer valoraciones';
  end if;
  if has_function_privilege('anon', 'public.valoracion_comunidad(uuid)', 'execute') then
    raise exception 'FALLO: anon puede leer la media';
  end if;
  begin
    insert into public.valoraciones (usuario_id, vino_id, puntuacion) values
      ('00000000-0000-4000-8000-0000000000c1', '60000000-0000-4000-8000-0000000000c1', 6);
    raise exception 'FALLO: puntuación 6 aceptada';
  exception when check_violation then null;
  end;
end
$$;

-- Usuario A valora con 5.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-0000000000c1", "role": "authenticated"}';
insert into public.valoraciones (usuario_id, vino_id, puntuacion) values
  ('00000000-0000-4000-8000-0000000000c1', '60000000-0000-4000-8000-0000000000c1', 5);
do $$
begin
  begin
    insert into public.valoraciones (usuario_id, vino_id, puntuacion) values
      ('00000000-0000-4000-8000-0000000000c2', '60000000-0000-4000-8000-0000000000c1', 1);
    raise exception 'FALLO: A valoró en nombre de B';
  exception when insufficient_privilege then null;
  end;
end
$$;

-- Usuario B valora con 2: no ve la de A, pero sí la media (3,5 de 2).
set local request.jwt.claims to '{"sub": "00000000-0000-4000-8000-0000000000c2", "role": "authenticated"}';
insert into public.valoraciones (usuario_id, vino_id, puntuacion) values
  ('00000000-0000-4000-8000-0000000000c2', '60000000-0000-4000-8000-0000000000c1', 2);
do $$
declare
  r record;
begin
  if (select count(*) from public.valoraciones) <> 1 then
    raise exception 'FALLO: B ve valoraciones ajenas';
  end if;
  update public.valoraciones set puntuacion = 5 where usuario_id = '00000000-0000-4000-8000-0000000000c1';
  select * into r from public.valoracion_comunidad('60000000-0000-4000-8000-0000000000c1');
  if r.media <> 3.5 or r.num <> 2 then
    raise exception 'FALLO: media % de % (esperado 3.5 de 2)', r.media, r.num;
  end if;
  select * into r from public.valoracion_comunidad('60000000-0000-4000-8000-0000000000c2');
  if r.num <> 0 or r.media is not null then
    raise exception 'FALLO: vino sin valoraciones con media %', r.media;
  end if;
end
$$;

reset role;

-- Borrar el vino se lleva sus valoraciones.
delete from public.vinos where id = '60000000-0000-4000-8000-0000000000c1';
do $$
begin
  if exists (select 1 from public.valoraciones) then
    raise exception 'FALLO: quedan valoraciones de un vino borrado';
  end if;
end
$$;

select 'valoraciones_check OK' as resultado;

rollback;
