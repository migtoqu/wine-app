-- Comprobación de los filtros de tienda, puntuación y medalla de listar_vinos y del
-- filtro de servicios de listar_bodegas (migración 20261204140000), y de las opciones
-- de tienda de opciones_filtro_vinos. Se ejecutan como anon, igual que en la web.
--
-- Autocontenido: crea datos de prueba y lo deshace todo con rollback. Cualquier fallo
-- lanza una excepción con el prefijo "FALLO". Ejecutar como `postgres`.

begin;

insert into public.bodegas (id, nombre, slug) values
  ('f7000000-0000-4000-8000-000000000001', 'Bodega Filtros Uno', 'filtros-uno'),
  ('f7000000-0000-4000-8000-000000000002', 'Bodega Filtros Dos', 'filtros-dos');

-- A: 96 en guía /100, oro en Vinoselección-test. B: 17/20 (= 85), plata, tienda de bodega.
-- C: premio oculto por el admin y oferta en tienda desactivada. D: nada.
insert into public.vinos (id, bodega_id, nombre, slug, tipo) values
  ('f7100000-0000-4000-8000-000000000001', 'f7000000-0000-4000-8000-000000000001', 'Filtros A', 'filtros-a', 'tinto'),
  ('f7100000-0000-4000-8000-000000000002', 'f7000000-0000-4000-8000-000000000001', 'Filtros B', 'filtros-b', 'tinto'),
  ('f7100000-0000-4000-8000-000000000003', 'f7000000-0000-4000-8000-000000000001', 'Filtros C', 'filtros-c', 'tinto'),
  ('f7100000-0000-4000-8000-000000000004', 'f7000000-0000-4000-8000-000000000001', 'Filtros D', 'filtros-d', 'tinto');

insert into public.certamenes (id, nombre, slug, tipo, escala_max) values
  ('f7200000-0000-4000-8000-000000000001', 'Guía Filtros 100', 'filtros-guia-100', 'guia', 100),
  ('f7200000-0000-4000-8000-000000000002', 'Guía Filtros 20', 'filtros-guia-20', 'guia', 20),
  ('f7200000-0000-4000-8000-000000000003', 'Concurso Filtros', 'filtros-concurso', 'concurso', null);

insert into public.premios (certamen_id, vino_id, edicion, medalla, puntos, id_externo, oculto_admin) values
  ('f7200000-0000-4000-8000-000000000001', 'f7100000-0000-4000-8000-000000000001', 2024, null, 96, 'fa-1', false),
  ('f7200000-0000-4000-8000-000000000003', 'f7100000-0000-4000-8000-000000000001', 2024, 'oro', null, 'fa-2', false),
  ('f7200000-0000-4000-8000-000000000002', 'f7100000-0000-4000-8000-000000000002', 2024, null, 17, 'fb-1', false),
  ('f7200000-0000-4000-8000-000000000003', 'f7100000-0000-4000-8000-000000000002', 2024, 'plata', null, 'fb-2', false),
  ('f7200000-0000-4000-8000-000000000001', 'f7100000-0000-4000-8000-000000000003', 2024, 'gran_oro', 99, 'fc-1', true);

insert into public.tiendas (id, nombre, slug, web, tipo, bodega_id, activa) values
  ('f7300000-0000-4000-8000-000000000001', 'Tienda Filtros', 'filtros-tienda', 'https://f1.example.test', 'especializada', null, true),
  ('f7300000-0000-4000-8000-000000000002', 'Tienda Bodega Filtros', 'filtros-tienda-bodega', 'https://f2.example.test', 'bodega',
   'f7000000-0000-4000-8000-000000000001', true),
  ('f7300000-0000-4000-8000-000000000003', 'Tienda Filtros Off', 'filtros-tienda-off', 'https://f3.example.test', 'especializada', null, false);

insert into public.ofertas (tienda_id, vino_id, id_externo, url, precio) values
  ('f7300000-0000-4000-8000-000000000001', 'f7100000-0000-4000-8000-000000000001', 'fa', 'https://f1.example.test/a', 20),
  ('f7300000-0000-4000-8000-000000000002', 'f7100000-0000-4000-8000-000000000002', 'fb', 'https://f2.example.test/b', 15),
  ('f7300000-0000-4000-8000-000000000003', 'f7100000-0000-4000-8000-000000000003', 'fc', 'https://f3.example.test/c', 10);

insert into public.servicios_bodega (bodega_id, tipo, titulo, activo) values
  ('f7000000-0000-4000-8000-000000000001', 'visita', 'Visita filtros', true),
  ('f7000000-0000-4000-8000-000000000001', 'alojamiento', 'Alojamiento viejo', false),
  ('f7000000-0000-4000-8000-000000000002', 'restaurante', 'Restaurante filtros', true);

set local role anon;

do $$
declare
  got text[];
  esperado text[];
  casos jsonb := jsonb_build_array(
    jsonb_build_object('n', 'sin filtros', 'args', '{}'::jsonb, 'ok', '{filtros-a,filtros-b,filtros-c,filtros-d}'),
    jsonb_build_object('n', 'puntos 90', 'args', '{"puntos_min":90}'::jsonb, 'ok', '{filtros-a}'),
    jsonb_build_object('n', 'puntos 85 (17/20)', 'args', '{"puntos_min":85}'::jsonb, 'ok', '{filtros-a,filtros-b}'),
    jsonb_build_object('n', 'medalla cualquiera', 'args', '{"medalla":"cualquiera"}'::jsonb, 'ok', '{filtros-a,filtros-b}'),
    jsonb_build_object('n', 'medalla oro', 'args', '{"medalla":"oro"}'::jsonb, 'ok', '{filtros-a}'),
    jsonb_build_object('n', 'tienda', 'args', '{"tienda":"filtros-tienda"}'::jsonb, 'ok', '{filtros-a}'),
    jsonb_build_object('n', 'tienda directa', 'args', '{"tienda":"directa"}'::jsonb, 'ok', '{filtros-b}'),
    jsonb_build_object('n', 'tienda desactivada', 'args', '{"tienda":"filtros-tienda-off"}'::jsonb, 'ok', '{}')
  );
  c jsonb;
begin
  for c in select * from jsonb_array_elements(casos) loop
    select coalesce(array_agg(slug order by slug), '{}') into got
    from public.listar_vinos(
      bodega => 'filtros-uno', orden => 'nombre',
      tienda => c->'args'->>'tienda',
      puntos_min => (c->'args'->>'puntos_min')::numeric,
      medalla => c->'args'->>'medalla');
    esperado := (c->>'ok')::text[];
    if got is distinct from esperado then
      raise exception 'FALLO (listar_vinos %): % en vez de %', c->>'n', got, esperado;
    end if;
  end loop;

  select array_agg(slug order by slug) into got
  from public.listar_bodegas(q => 'Bodega Filtros', servicios => '{visita}', limite => 48)
  where slug like 'filtros-%';
  if got is distinct from '{filtros-uno}'::text[] then
    raise exception 'FALLO (servicios visita): %', got;
  end if;
  select array_agg(slug order by slug) into got
  from public.listar_bodegas(q => 'Bodega Filtros', servicios => '{visita,restaurante}', limite => 48)
  where slug like 'filtros-%';
  if got is distinct from '{filtros-dos,filtros-uno}'::text[] then
    raise exception 'FALLO (servicios visita o restaurante): %', got;
  end if;
  if exists (
    select 1 from public.listar_bodegas(q => 'Bodega Filtros', servicios => '{alojamiento}', limite => 48)
    where slug like 'filtros-%'
  ) then
    raise exception 'FALLO (servicios): cuenta un servicio inactivo';
  end if;

  if not exists (select 1 from public.opciones_filtro_vinos() where grupo = 'tienda' and valor = 'filtros-tienda') then
    raise exception 'FALLO (opciones): falta la tienda especializada';
  end if;
  if not exists (select 1 from public.opciones_filtro_vinos() where grupo = 'tienda' and valor = 'directa') then
    raise exception 'FALLO (opciones): falta la opción de tienda de bodega';
  end if;
  if exists (select 1 from public.opciones_filtro_vinos() where grupo = 'tienda' and valor like 'filtros-tienda-%') then
    raise exception 'FALLO (opciones): lista tiendas de bodega o desactivadas';
  end if;
end;
$$;

reset role;
rollback;
