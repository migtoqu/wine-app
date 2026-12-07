-- Escáner de botellas, segunda vía: parecido de imagen.
--
-- El navegador calcula el embedding de la foto (SigLIP base, versión q4) y
-- la base de datos devuelve los vinos con fotos de botella más parecidas.
-- Se combina con la búsqueda por texto (identificar_etiqueta_v3): ver
-- docs/research/escaner-algoritmos.md, «D a fondo» y «Texto + imagen».
--
-- Los embeddings de las fotos del catálogo los calcula y sube
-- scripts/embeddings-imagenes (workflow semanal) con SigLIP base en fp32.

create extension if not exists vector with schema extensions;

create table public.imagenes_embeddings (
  imagen_id  uuid primary key references public.imagenes (id) on delete cascade,
  -- La URL con la que se calculó: si la imagen cambia de URL, se recalcula.
  url        text not null,
  modelo     text not null,
  embedding  extensions.vector(768) not null,
  created_at timestamptz not null default now()
);

comment on table public.imagenes_embeddings is
  'Embedding (SigLIP, normalizado) de cada foto de botella, para reconocer vinos por la imagen.';

create index imagenes_embeddings_hnsw on public.imagenes_embeddings
  using hnsw (embedding extensions.vector_cosine_ops);

alter table public.imagenes_embeddings enable row level security;

-- Lectura para la búsqueda (no hay nada privado: se deriva de fotos públicas).
-- Solo escribe el service role (que salta RLS).
create policy imagenes_embeddings_lectura on public.imagenes_embeddings
  for select to authenticated using (true);
grant select on public.imagenes_embeddings to authenticated;

-- Vinos cuyas fotos de botella más se parecen a la de la consulta, uno por
-- vino (su foto más parecida). Mismas columnas que identificar_etiqueta_v3:
-- puntuacion es la similitud coseno (0-1) y etapa 'imagen'.
create or replace function public.identificar_por_imagen(embedding real[], limite integer default 8)
returns table (
  vino_id uuid, vino_slug text, vino_nombre text, tipo public.tipo_vino,
  bodega_slug text, bodega_nombre text, bodega_reconocida boolean, puntuacion real, etapa text
)
language sql
stable
set search_path = ''
as $$
  with q as (
    select identificar_por_imagen.embedding::extensions.vector(768) as e
  ),
  -- Vecinos más cercanos (índice HNSW); de sobra para sacar `limite` vinos.
  cercanas as (
    select ie.imagen_id, 1 - (ie.embedding operator(extensions.<=>) q.e) as sim
    from public.imagenes_embeddings ie, q
    order by ie.embedding operator(extensions.<=>) q.e
    limit 200
  ),
  por_vino as (
    select distinct on (coalesce(i.vino_id, a.vino_id))
      coalesce(i.vino_id, a.vino_id) as vino_id, c.sim
    from cercanas c
    join public.imagenes i on i.id = c.imagen_id
    left join public.anadas a on a.id = i.anada_id
    where i.estado_enlace <> 'oculto' and coalesce(i.vino_id, a.vino_id) is not null
    order by coalesce(i.vino_id, a.vino_id), c.sim desc
  )
  select v.id, v.slug, v.nombre, v.tipo, b.slug, b.nombre, false, pv.sim::real, 'imagen'
  from por_vino pv
  join public.vinos v on v.id = pv.vino_id
  join public.bodegas b on b.id = v.bodega_id
  order by pv.sim desc, v.nombre, v.id
  limit greatest(1, least(coalesce(identificar_por_imagen.limite, 8), 20));
$$;

revoke all on function public.identificar_por_imagen(real[], integer) from public, anon;
grant execute on function public.identificar_por_imagen(real[], integer) to authenticated;
