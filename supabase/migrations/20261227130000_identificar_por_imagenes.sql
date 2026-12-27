-- Escáner de botellas, vía de imagen: dos huellas por foto y búsqueda exacta.
--
-- Hasta ahora cada foto del catálogo tenía una sola huella, de la botella
-- entera, y se comparaba con la foto del usuario, que encuadra la etiqueta.
-- Con una segunda huella de la zona de la etiqueta y tres encuadres de la
-- foto del usuario, el acierto a la primera de esta vía pasa del 55 % al 70 %
-- en el banco de pruebas (docs/research/escaner-algoritmos.md).
--
-- Para que quepa el doble de huellas en el plan gratuito: halfvec (2 bytes por
-- número, sin pérdida apreciable) y sin índice HNSW, que ocupaba más que los
-- datos. Recorrer las ~29.000 huellas es rápido y, además, exacto.

drop index public.imagenes_embeddings_hnsw;

alter table public.imagenes_embeddings
  alter column embedding type extensions.halfvec(768) using embedding::extensions.halfvec(768),
  add column vista text not null default 'entera' check (vista in ('entera', 'etiqueta')),
  drop constraint imagenes_embeddings_pkey,
  add primary key (imagen_id, vista);

-- En la tabla, no aparte (TOAST): se recorren todas en cada búsqueda.
alter table public.imagenes_embeddings alter column embedding set storage main;

comment on column public.imagenes_embeddings.vista is
  'Qué parte de la foto: la botella entera o la zona de la etiqueta.';

-- embeddings: lista de huellas (768 números cada una) de la foto del usuario,
-- una por encuadre. Parecido de una foto del catálogo: la media, entre los
-- encuadres, de su huella más parecida. `puntuacion` es cuánto destaca ese
-- parecido sobre el de la foto que queda en el puesto 400: los parecidos
-- absolutos no dicen nada (todas las botellas se parecen).
create or replace function public.identificar_por_imagenes(embeddings jsonb, limite integer default 60)
returns table (
  vino_id uuid, vino_slug text, vino_nombre text, tipo public.tipo_vino,
  bodega_slug text, bodega_nombre text, bodega_reconocida boolean, puntuacion real, similitud real
)
language sql
stable
set search_path = ''
as $$
  with q as materialized (
    select e.n, (e.v::text)::extensions.halfvec(768) as v
    from jsonb_array_elements(identificar_por_imagenes.embeddings) with ordinality as e(v, n)
    where e.n <= 4
  ),
  por_foto as materialized (
    select x.imagen_id, avg(x.s) as s
    from (
      select ie.imagen_id, q.n, max(-(ie.embedding operator(extensions.<#>) q.v)) as s
      from public.imagenes_embeddings ie cross join q
      group by ie.imagen_id, q.n
    ) x
    group by x.imagen_id
  ),
  cercanas as materialized (
    select pf.imagen_id, pf.s from por_foto pf order by pf.s desc limit 400
  ),
  ref as (select min(c.s) as s from cercanas c),
  por_vino as (
    select distinct on (coalesce(i.vino_id, a.vino_id)) coalesce(i.vino_id, a.vino_id) as vino_id, c.s
    from cercanas c
    join public.imagenes i on i.id = c.imagen_id
    left join public.anadas a on a.id = i.anada_id
    where i.estado_enlace <> 'oculto' and coalesce(i.vino_id, a.vino_id) is not null
    order by coalesce(i.vino_id, a.vino_id), c.s desc
  )
  select v.id, v.slug, v.nombre, v.tipo, b.slug, b.nombre, false, (pv.s - ref.s)::real, pv.s::real
  from por_vino pv
  cross join ref
  join public.vinos v on v.id = pv.vino_id
  join public.bodegas b on b.id = v.bodega_id
  order by pv.s desc, v.nombre, v.id
  limit greatest(1, least(coalesce(identificar_por_imagenes.limite, 60), 100));
$$;

revoke all on function public.identificar_por_imagenes(jsonb, integer) from public, anon;
grant execute on function public.identificar_por_imagenes(jsonb, integer) to authenticated;

-- La de antes (una sola huella), para las versiones de la app ya abiertas.
create or replace function public.identificar_por_imagen(embedding real[], limite integer default 8)
returns table (
  vino_id uuid, vino_slug text, vino_nombre text, tipo public.tipo_vino,
  bodega_slug text, bodega_nombre text, bodega_reconocida boolean, puntuacion real, etapa text
)
language sql
stable
set search_path = ''
as $$
  select r.vino_id, r.vino_slug, r.vino_nombre, r.tipo, r.bodega_slug, r.bodega_nombre, false, r.similitud, 'imagen'
  from public.identificar_por_imagenes(
    jsonb_build_array(to_jsonb(identificar_por_imagen.embedding)), least(coalesce(identificar_por_imagen.limite, 8), 20)
  ) r;
$$;
