-- Comprobación de identificar_por_imagen (migración
-- 20261207170000_identificar_por_imagen): vino con la foto más parecida
-- primero, un resultado por vino (su mejor foto), fotos ocultas fuera y foto
-- enlazada por añada o por vino. Autocontenido: todo se deshace con rollback.
-- Cualquier fallo lanza una excepción con el prefijo "FALLO".

begin;

insert into public.bodegas (id, nombre, slug) values
  ('b0000000-0000-4000-8000-0000000000f1', 'Bodega Imagen Check', 'img-check-bodega');
insert into public.vinos (id, bodega_id, nombre, slug, tipo) values
  ('a0000000-0000-4000-8000-0000000000f1', 'b0000000-0000-4000-8000-0000000000f1', 'Vino Uno', 'img-check-uno', 'tinto'),
  ('a0000000-0000-4000-8000-0000000000f2', 'b0000000-0000-4000-8000-0000000000f1', 'Vino Dos', 'img-check-dos', 'blanco'),
  ('a0000000-0000-4000-8000-0000000000f3', 'b0000000-0000-4000-8000-0000000000f1', 'Vino Oculto', 'img-check-oculto', 'tinto');
insert into public.anadas (id, vino_id, anio) values
  ('c0000000-0000-4000-8000-0000000000f1', 'a0000000-0000-4000-8000-0000000000f1', 2020);
insert into public.imagenes (id, anada_id, vino_id, url, tipo, estado_enlace) values
  -- Dos fotos del vino uno (por añada): una casi igual a la consulta.
  ('d0000000-0000-4000-8000-0000000000f1', 'c0000000-0000-4000-8000-0000000000f1', null, 'https://x.test/1a.jpg', 'botella', 'ok'),
  ('d0000000-0000-4000-8000-0000000000f2', 'c0000000-0000-4000-8000-0000000000f1', null, 'https://x.test/1b.jpg', 'botella', 'ok'),
  -- Vino dos, enlazada al vino.
  ('d0000000-0000-4000-8000-0000000000f3', null, 'a0000000-0000-4000-8000-0000000000f2', 'https://x.test/2.jpg', 'botella', 'ok'),
  -- Oculta: la más parecida de todas, pero no debe salir.
  ('d0000000-0000-4000-8000-0000000000f4', null, 'a0000000-0000-4000-8000-0000000000f3', 'https://x.test/3.jpg', 'botella', 'oculto');

-- Vectores de 768 dimensiones: base en el eje 1, 2 o 3 (más un poco de ruido).
create temporary table _v (imagen_id uuid, e real[]) on commit drop;
insert into _v
select id, array(select case when g = eje then 1 else (case when g = eje2 then peso else 0 end) end::real
                 from generate_series(1, 768) g)
from (values
  ('d0000000-0000-4000-8000-0000000000f1'::uuid, 1, 2, 0.1),
  ('d0000000-0000-4000-8000-0000000000f2'::uuid, 1, 3, 0.9),
  ('d0000000-0000-4000-8000-0000000000f3'::uuid, 2, 1, 0.3),
  ('d0000000-0000-4000-8000-0000000000f4'::uuid, 1, 2, 0.0)
) t(id, eje, eje2, peso);

insert into public.imagenes_embeddings (imagen_id, url, modelo, embedding)
select v.imagen_id, i.url, 'check', v.e::extensions.vector(768)
from _v v join public.imagenes i on i.id = v.imagen_id;

do $$
declare
  _q real[] := array(select case when g = 1 then 1 else 0 end::real from generate_series(1, 768) g);
  _slugs text[];
  _n int;
begin
  select array_agg(vino_slug order by puntuacion desc) into _slugs
  from public.identificar_por_imagen(_q, 8);

  if _slugs[1] is distinct from 'img-check-uno' then
    raise exception 'FALLO: primero debía ser img-check-uno y es %', _slugs[1];
  end if;
  if 'img-check-oculto' = any(_slugs) then
    raise exception 'FALLO: sale un vino cuya única foto está oculta';
  end if;
  select count(*) into _n from public.identificar_por_imagen(_q, 8) where vino_slug = 'img-check-uno';
  if _n <> 1 then
    raise exception 'FALLO: img-check-uno sale % veces (una por vino)', _n;
  end if;
  if not ('img-check-dos' = any(_slugs)) then
    raise exception 'FALLO: falta img-check-dos (foto enlazada al vino)';
  end if;
  if exists (select 1 from public.identificar_por_imagen(_q, 8) where etapa <> 'imagen' or bodega_reconocida) then
    raise exception 'FALLO: etapa o bodega_reconocida inesperadas';
  end if;

  -- Dos huellas por foto (20261227130000): si la consulta se parece a la de la
  -- etiqueta del vino dos, gana aunque la botella entera no se parezca.
  insert into public.imagenes_embeddings (imagen_id, vista, url, modelo, embedding)
  values ('d0000000-0000-4000-8000-0000000000f3', 'etiqueta', 'https://x.test/2.jpg', 'check',
          array(select case when g = 5 then 1 else 0 end::real from generate_series(1, 768) g)::extensions.halfvec(768));
  _q := array(select case when g = 5 then 1 else 0 end::real from generate_series(1, 768) g);
  select array_agg(vino_slug order by puntuacion desc) into _slugs
  from public.identificar_por_imagenes(jsonb_build_array(to_jsonb(_q), to_jsonb(_q)), 8);
  if _slugs[1] is distinct from 'img-check-dos' then
    raise exception 'FALLO: con la huella de la etiqueta debía ganar img-check-dos y es %', _slugs[1];
  end if;
end $$;

rollback;
