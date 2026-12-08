-- Búsqueda rápida: consultas de 2 letras sin recorrer medio catálogo.
-- Con «ri», el patrón «%ri%» casaba 3.376 vinos y 511 bodegas (más todos los vinos de esas
-- bodegas) y la función tardaba 0,7–0,9 s en cada pulsación. Con menos de 3 letras ahora solo
-- cuenta el inicio de una palabra («Rioja», «Bodegas Riojanas», no «Marqués de Murrieta») y no se
-- añaden los vinos de las bodegas que coinciden: unas 460 filas en lugar de varios miles.
-- Desde 3 letras el comportamiento no cambia.
create or replace function public.buscar_catalogo(q text, limite integer default 5)
returns table(entidad text, id uuid, slug text, nombre text, subtitulo text, tipo_vino public.tipo_vino, relevancia real)
language plpgsql
stable
set search_path to ''
as $function$
#variable_conflict use_column
declare
  _qn text := public.normalizar_busqueda(buscar_catalogo.q);
  _corta boolean := coalesce(length(public.normalizar_busqueda(buscar_catalogo.q)), 0) < 3;
  _patron text;
  _patron2 text;
  _lim integer := least(greatest(coalesce(buscar_catalogo.limite, 5), 1), 20);
begin
  if coalesce(length(_qn), 0) < 2 then
    return;
  end if;
  if _corta then
    -- Inicio del nombre o de cualquier palabra suya.
    _patron := substr(public.patron_contiene(buscar_catalogo.q), 2);
    _patron2 := '% ' || _patron;
  else
    _patron := public.patron_contiene(buscar_catalogo.q);
    _patron2 := _patron;
  end if;
  -- Umbral del operador indexable <% (solo en esta transacción).
  perform set_config('pg_trgm.word_similarity_threshold', '0.4', true);

  return query
  with bodegas_coinciden as (
    select x.id, max(x.rel) as rel
    from (
      select b.id, public.relevancia_nombre(_qn, b.nombre) as rel
      from public.bodegas b
      where (not _corta and _qn operator(extensions.<%) public.f_unaccent(b.nombre))
         or public.f_unaccent(b.nombre) ilike _patron
         or public.f_unaccent(b.nombre) ilike _patron2
      union all
      -- Otros nombres de la bodega (razón social, consejo regulador, marcas).
      select n.bodega_id,
             (public.relevancia_nombre(_qn, n.nombre) * case n.tipo when 'nombre' then 0.95 else 0.85 end)::real
      from public.bodega_nombres n
      where (not _corta and _qn operator(extensions.<%) public.f_unaccent(n.nombre))
         or public.f_unaccent(n.nombre) ilike _patron
         or public.f_unaccent(n.nombre) ilike _patron2
    ) x
    group by x.id
  ),
  vinos_coinciden as (
    select x.id, max(x.rel) as rel
    from (
      select v.id, public.relevancia_nombre(_qn, v.nombre) as rel
      from public.vinos v
      where (not _corta and _qn operator(extensions.<%) public.f_unaccent(v.nombre))
         or public.f_unaccent(v.nombre) ilike _patron
         or public.f_unaccent(v.nombre) ilike _patron2
      union all
      select v.id, (bc.rel * 0.8)::real
      from bodegas_coinciden bc
      join public.vinos v on v.bodega_id = bc.id
      where not _corta
    ) x
    group by x.id
  ),
  resultados as (
    select
      'vino'::text as entidad, v.id, v.slug, v.nombre, b.nombre as subtitulo,
      v.tipo as tipo_vino, vc.rel as relevancia,
      row_number() over (order by vc.rel desc, length(v.nombre), v.nombre, v.id) as n
    from vinos_coinciden vc
    join public.vinos v on v.id = vc.id
    join public.bodegas b on b.id = v.bodega_id
    union all
    select
      'bodega'::text, b.id, b.slug, b.nombre,
      nullif(concat_ws(', ', b.municipio, b.provincia), ''),
      null::public.tipo_vino, bc.rel,
      row_number() over (order by bc.rel desc, length(b.nombre), b.nombre, b.id)
    from bodegas_coinciden bc
    join public.bodegas b on b.id = bc.id
  )
  select r.entidad, r.id, r.slug, r.nombre, r.subtitulo, r.tipo_vino, r.relevancia
  from resultados r
  where r.n <= _lim
  order by r.entidad desc, r.n;  -- primero vinos, luego bodegas
end;
$function$;
