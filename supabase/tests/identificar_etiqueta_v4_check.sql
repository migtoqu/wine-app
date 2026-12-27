-- Comprobación de identificar_etiqueta_v4 (20261227120000): el caso real que
-- falló (Caminos Blancos, de Dominio Lubiano), erratas de OCR, D.O. impresa y
-- contradicciones. Autocontenido: todo se deshace con rollback. Cualquier
-- fallo lanza una excepción con el prefijo "FALLO".

begin;

insert into public.denominaciones (id, nombre, slug, tipo) values
  ('d0000000-0000-4000-8000-0000000000f1', 'Ribera de Prueba', 'v4-check-ribera', 'do')
  on conflict do nothing;
insert into public.bodegas (id, nombre, slug) values
  ('b0000000-0000-4000-8000-0000000000f1', 'Dominio Lubiano', 'v4-check-lubiano'),
  ('b0000000-0000-4000-8000-0000000000f2', 'Protos Bodegas Ribera Prueba de Peñafiel', 'v4-check-protos'),
  ('b0000000-0000-4000-8000-0000000000f3', 'Bodegas Tres', 'v4-check-tres'),
  ('b0000000-0000-4000-8000-0000000000f4', 'Bodegas Cuatro', 'v4-check-cuatro'),
  ('b0000000-0000-4000-8000-0000000000f5', 'Bodegas Quinta', 'v4-check-quinta');
insert into public.vinos (id, bodega_id, nombre, slug, tipo, denominacion_id) values
  ('a0000000-0000-4000-8000-0000000000f1', 'b0000000-0000-4000-8000-0000000000f1', 'Caminos Blancos', 'v4-check-caminos', 'tinto', 'd0000000-0000-4000-8000-0000000000f1'),
  ('a0000000-0000-4000-8000-0000000000f2', 'b0000000-0000-4000-8000-0000000000f1', 'Lubiano 6 meses', 'v4-check-6meses', 'tinto', 'd0000000-0000-4000-8000-0000000000f1'),
  ('a0000000-0000-4000-8000-0000000000f3', 'b0000000-0000-4000-8000-0000000000f2', 'Protos Reserva', 'v4-check-protos-reserva', 'tinto', 'd0000000-0000-4000-8000-0000000000f1'),
  ('a0000000-0000-4000-8000-0000000000f4', 'b0000000-0000-4000-8000-0000000000f2', 'Protos Gran Reserva', 'v4-check-protos-gran', 'tinto', 'd0000000-0000-4000-8000-0000000000f1'),
  ('a0000000-0000-4000-8000-0000000000f5', 'b0000000-0000-4000-8000-0000000000f3', 'Zarzalejo', 'v4-check-zarzalejo', 'tinto', 'd0000000-0000-4000-8000-0000000000f1'),
  ('a0000000-0000-4000-8000-0000000000f6', 'b0000000-0000-4000-8000-0000000000f4', 'Mochuelo Verdejo', 'v4-check-mochuelo-v', 'blanco', 'd0000000-0000-4000-8000-0000000000f1'),
  ('a0000000-0000-4000-8000-0000000000f7', 'b0000000-0000-4000-8000-0000000000f4', 'Mochuelo Sauvignon', 'v4-check-mochuelo-s', 'blanco', 'd0000000-0000-4000-8000-0000000000f1'),
  ('a0000000-0000-4000-8000-0000000000f8', 'b0000000-0000-4000-8000-0000000000f5', 'Farallon', 'v4-check-farallon', 'tinto', 'd0000000-0000-4000-8000-0000000000f1');
-- Relleno: lo rara que es una palabra se mide contra el resto del catálogo.
insert into public.vinos (bodega_id, nombre, slug, tipo)
select 'b0000000-0000-4000-8000-0000000000f5', 'Relleno ' || (1000 + g), 'v4-check-relleno-' || g, 'tinto'
from generate_series(1, 400) g;

do $$
declare
  caso record;
  _top text;
begin
  for caso in
    select * from (values
      -- Lo que dice la etiqueta, sin la bodega: ganaba Protos por la D.O.
      (E'CAMINOS BLANCOS\nRIBERA DE PRUEBA', 'v4-check-caminos'),
      (E'CAMINOS BLANCOS\nLubiano\nDOMINIO\nRIBERA DE PRUEBA', 'v4-check-caminos'),
      -- Letras perdidas y palabras pegadas.
      (E'AMINOS BLANCOS\nubiano\nDOMINIO\nRIBERA DE PRUEBA', 'v4-check-caminos'),
      ('CAMINOSBLANCOS', 'v4-check-caminos'),
      -- La bodega con la D.O. en el nombre se sigue encontrando por su marca.
      (E'PROTOS\nRESERVA\nRIBERA DE PRUEBA', 'v4-check-protos-reserva'),
      (E'PROTOS\nGRAN RESERVA\nRIBERA DE PRUEBA', 'v4-check-protos-gran'),
      ('MOCHUELO SAUVLGNON', 'v4-check-mochuelo-s'),
      ('MOCHUELO VERDEJO', 'v4-check-mochuelo-v')
    ) as t(texto, esperado)
  loop
    select r.vino_slug into _top from public.identificar_etiqueta_v4(caso.texto, 3) r limit 1;
    if _top is distinct from caso.esperado then
      raise exception 'FALLO: «%» → % (esperado %)', caso.texto, _top, caso.esperado;
    end if;
  end loop;

  if exists (select 1 from public.identificar_etiqueta_v4('..', 3)) then
    raise exception 'FALLO: texto vacío devuelve resultados';
  end if;
  if exists (select 1 from public.identificar_etiqueta_v4('CAMINOS BLANCOS', 20) r where r.puntuacion is null) then
    raise exception 'FALLO: puntuación NULL';
  end if;
end;
$$;

rollback;
