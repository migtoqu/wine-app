-- Comprobación de identificar_etiqueta_v3 (migraciones
-- 20261207140000_identificar_etiqueta_v3 y 20261207150000_..._nulos y 20261207160000_..._desempate): bodega por su marca, desempate por
-- lo que dice la etiqueta, contradicción de variedad y pistas de un modelo de
-- visión. Autocontenido: todo se deshace con rollback. Cualquier fallo lanza
-- una excepción con el prefijo "FALLO".

begin;

insert into public.bodegas (id, nombre, slug) values
  ('b0000000-0000-4000-8000-0000000000e1', 'Yllera Bodegas & Viñedos', 'v3-check-yllera'),
  ('b0000000-0000-4000-8000-0000000000e2', 'Bodegas Otra Casa', 'v3-check-otra'),
  ('b0000000-0000-4000-8000-0000000000e3', 'Bodegas Quintanar Velasco', 'v3-check-quintanar');
insert into public.vinos (id, bodega_id, nombre, slug, tipo) values
  ('a0000000-0000-4000-8000-0000000000e1', 'b0000000-0000-4000-8000-0000000000e1', 'Yllera', 'v3-check-yllera-tinto', 'tinto'),
  ('a0000000-0000-4000-8000-0000000000e2', 'b0000000-0000-4000-8000-0000000000e1', 'Yllera Verdejo Vendimia Nocturna', 'v3-check-yllera-verdejo', 'blanco'),
  ('a0000000-0000-4000-8000-0000000000e3', 'b0000000-0000-4000-8000-0000000000e1', 'Yllera Sauvignon Blanc Vendimia Nocturna', 'v3-check-yllera-sb', 'blanco'),
  ('a0000000-0000-4000-8000-0000000000e4', 'b0000000-0000-4000-8000-0000000000e2', 'Zarzalejo Crianza', 'v3-check-zarzalejo', 'tinto'),
  ('a0000000-0000-4000-8000-0000000000e5', 'b0000000-0000-4000-8000-0000000000e3', 'Quintanar Velasco', 'v3-check-quintanar-vino', 'tinto'),
  ('a0000000-0000-4000-8000-0000000000e6', 'b0000000-0000-4000-8000-0000000000e3', 'Otero Alto', 'v3-check-otero', 'tinto'),
  ('a0000000-0000-4000-8000-0000000000e7', 'b0000000-0000-4000-8000-0000000000e3', 'Velasco', 'v3-check-velasco', 'tinto');

do $$
declare
  _top text;
begin
  -- OCR con erratas: «SAUVLGNON», la bodega solo como «YLLERA».
  select vino_slug into _top
  from public.identificar_etiqueta_v3(E'YLLERA\nSAUVLGNON BLANC\nVENDIMIA NOCTURNA\nRueda', null, 3) limit 1;
  if _top is distinct from 'v3-check-yllera-sb' then
    raise exception 'FALLO: Yllera Sauvignon Blanc → %', _top;
  end if;

  -- «Verdejo» no puede ganar si la etiqueta dice «Sauvignon».
  if exists (
    select 1 from public.identificar_etiqueta_v3(E'YLLERA SAUVIGNON BLANC VENDIMIA NOCTURNA', null, 3) r
    where r.vino_slug = 'v3-check-yllera-verdejo'
      and r.puntuacion >= (select max(x.puntuacion) from public.identificar_etiqueta_v3(E'YLLERA SAUVIGNON BLANC VENDIMIA NOCTURNA', null, 3) x)
  ) then
    raise exception 'FALLO: el Verdejo empata o gana con una etiqueta de Sauvignon';
  end if;

  -- Sin bodega en el texto: búsqueda global por nombre.
  select vino_slug into _top from public.identificar_etiqueta_v3('ZARZALEJO CRIANZA', null, 3) limit 1;
  if _top is distinct from 'v3-check-zarzalejo' then
    raise exception 'FALLO: búsqueda global → %', _top;
  end if;

  -- Pistas de un modelo de visión.
  select vino_slug into _top
  from public.identificar_etiqueta_v3('', '{"bodega": "Yllera", "nombre": "Verdejo Vendimia Nocturna", "tipo": "blanco"}'::jsonb, 3) limit 1;
  if _top is distinct from 'v3-check-yllera-verdejo' then
    raise exception 'FALLO: pistas → %', _top;
  end if;

  -- Solo palabras del nombre de la bodega: ninguna puntuación NULL (antes
  -- salían NULL y, al ordenar desc, por delante de todo).
  if exists (select 1 from public.identificar_etiqueta_v3('QUINTANAR VELASCO', null, 5) r where r.puntuacion is null) then
    raise exception 'FALLO: puntuación NULL';
  end if;
  select vino_slug into _top from public.identificar_etiqueta_v3('QUINTANAR VELASCO', null, 3) limit 1;
  if _top is distinct from 'v3-check-quintanar-vino' then
    -- «Velasco» empata en puntuación; gana el que explica más texto.
    raise exception 'FALLO: vino con el nombre de la bodega → %', _top;
  end if;

  -- Texto vacío o basura: nada.
  if exists (select 1 from public.identificar_etiqueta_v3('..', null, 3)) then
    raise exception 'FALLO: texto vacío devuelve resultados';
  end if;
end;
$$;

rollback;
