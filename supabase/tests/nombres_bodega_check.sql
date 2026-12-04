-- Comprobación de los nombres alternativos de bodega (migración 20261204150000): qué se
-- guarda desde registros_fuente (sin repetir el nombre de la ficha con otra forma
-- jurídica), que el trigger los mantiene al cambiar el registro y que el buscador los
-- usa. También que anon puede leerlos pero no escribirlos.
--
-- Autocontenido: crea datos de prueba y lo deshace todo con rollback. Cualquier fallo
-- lanza una excepción con el prefijo "FALLO". Ejecutar como `postgres`.

begin;

insert into public.fuentes (id, nombre, slug, tipo, url_base) values
  ('f8000000-0000-4000-8000-000000000001', 'Fuente Nombres', 'nombres-fuente', 'otra', 'https://nombres.example.test');

insert into public.bodegas (id, nombre, slug) values
  ('f8100000-0000-4000-8000-000000000001', 'Zarzaparrilla Viticultores Ñ', 'nombres-uno'),
  ('f8100000-0000-4000-8000-000000000002', 'Bodega Nombres Destino', 'nombres-dos');

insert into public.vinos (id, bodega_id, nombre, slug, tipo) values
  ('f8200000-0000-4000-8000-000000000001', 'f8100000-0000-4000-8000-000000000001', 'Tinto Nombres', 'nombres-tinto', 'tinto');

-- R1: razón social con otro nombre, la misma con forma jurídica y dos marcas.
-- R2: emparejado pero con el mismo nombre que la ficha + forma jurídica → nada.
insert into public.registros_fuente (id, fuente_id, id_externo, datos, entidad_tipo, entidad_id, estado_emparejamiento) values
  ('f8300000-0000-4000-8000-000000000001', 'f8000000-0000-4000-8000-000000000001', 'r1',
   '{"nombre": "Quintaesencia Grupo Vinícola, S.L.", "marcas": ["Otoñal Escondido", "Zarzaparrilla Viticultores Ñ", "x"]}',
   'bodega', 'f8100000-0000-4000-8000-000000000001', 'emparejado'),
  ('f8300000-0000-4000-8000-000000000002', 'f8000000-0000-4000-8000-000000000001', 'r2',
   '{"nombre": "ZARZAPARRILLA VITICULTORES Ñ, SDAD. COOP."}',
   'bodega', 'f8100000-0000-4000-8000-000000000001', 'emparejado');

do $$
declare
  got text[];
begin
  select array_agg(tipo || ':' || nombre order by tipo, nombre) into got
  from public.bodega_nombres where bodega_id = 'f8100000-0000-4000-8000-000000000001';
  if got is distinct from array['marca:Otoñal Escondido', 'nombre:Quintaesencia Grupo Vinícola, S.L.'] then
    raise exception 'FALLO (carga): %', got;
  end if;

  if public.clave_nombre_bodega('BODEGAS PEÑALBA LÓPEZ, S.L.') <> 'bodegas penalba lopez'
     or public.clave_nombre_bodega('Montero & Rey, S.A.T.') <> 'montero & rey'
     or public.clave_nombre_bodega('Covides Sccl') <> 'covides'
     or public.clave_nombre_bodega('Unión Vitivinícola, S.A. (Marqués de Cáceres)') <> 'union vitivinicola s a marques de caceres' then
    raise exception 'FALLO (clave_nombre_bodega)';
  end if;
end;
$$;

-- El buscador encuentra la bodega por la razón social y por la marca.
set local role anon;
do $$
begin
  if not exists (select 1 from public.buscar_catalogo('Quintaesencia Grupo', 10) where slug = 'nombres-uno') then
    raise exception 'FALLO (buscar_catalogo): no encuentra la razón social';
  end if;
  if not exists (select 1 from public.buscar_catalogo('Otoñal Escondido', 10) where slug = 'nombres-uno') then
    raise exception 'FALLO (buscar_catalogo): no encuentra la marca';
  end if;
  if not exists (select 1 from public.listar_bodegas(q => 'Quintaesencia') where slug = 'nombres-uno') then
    raise exception 'FALLO (listar_bodegas): no encuentra la razón social';
  end if;
  if not exists (select 1 from public.listar_vinos(q => 'Quintaesencia') where slug = 'nombres-tinto') then
    raise exception 'FALLO (listar_vinos): no encuentra los vinos por la razón social';
  end if;
  if (select count(*) from public.bodega_nombres) = 0 then
    raise exception 'FALLO (RLS): anon no puede leer bodega_nombres';
  end if;
  begin
    insert into public.bodega_nombres (bodega_id, registro_id, tipo, nombre)
    values ('f8100000-0000-4000-8000-000000000001', 'f8300000-0000-4000-8000-000000000001', 'nombre', 'Hack');
    raise exception 'FALLO (RLS): anon escribe en bodega_nombres';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

-- Fusión: el registro pasa a otra bodega y sus nombres con él.
update public.registros_fuente set entidad_id = 'f8100000-0000-4000-8000-000000000002'
where id = 'f8300000-0000-4000-8000-000000000001';

do $$
begin
  if exists (select 1 from public.bodega_nombres where bodega_id = 'f8100000-0000-4000-8000-000000000001') then
    raise exception 'FALLO (fusión): quedan nombres en la bodega de origen';
  end if;
  -- En la de destino también entra el nombre de la marca que coincidía con la de origen.
  if (select count(*) from public.bodega_nombres where bodega_id = 'f8100000-0000-4000-8000-000000000002') <> 3 then
    raise exception 'FALLO (fusión): % nombres en destino',
      (select count(*) from public.bodega_nombres where bodega_id = 'f8100000-0000-4000-8000-000000000002');
  end if;
end;
$$;

-- Descartar el emparejamiento o cambiar los datos rehace los nombres.
update public.registros_fuente set datos = '{"nombre": "Nuevo Nombre Fuente"}'
where id = 'f8300000-0000-4000-8000-000000000001';
do $$
begin
  if (select array_agg(nombre) from public.bodega_nombres where registro_id = 'f8300000-0000-4000-8000-000000000001')
     is distinct from array['Nuevo Nombre Fuente'] then
    raise exception 'FALLO (datos): no se rehacen los nombres';
  end if;
end;
$$;

update public.registros_fuente set estado_emparejamiento = 'descartado'
where id = 'f8300000-0000-4000-8000-000000000001';
do $$
begin
  if exists (select 1 from public.bodega_nombres where registro_id = 'f8300000-0000-4000-8000-000000000001') then
    raise exception 'FALLO (descartado): siguen los nombres';
  end if;
end;
$$;

-- Al borrar la bodega se van sus nombres (cascade).
update public.registros_fuente set estado_emparejamiento = 'emparejado'
where id = 'f8300000-0000-4000-8000-000000000001';
delete from public.bodegas where id = 'f8100000-0000-4000-8000-000000000002';
do $$
begin
  if exists (select 1 from public.bodega_nombres where registro_id = 'f8300000-0000-4000-8000-000000000001') then
    raise exception 'FALLO (cascade): siguen los nombres de una bodega borrada';
  end if;
end;
$$;

rollback;
