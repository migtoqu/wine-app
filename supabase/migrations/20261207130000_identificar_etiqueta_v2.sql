-- Reconocimiento de etiquetas, segunda vuelta (Yllera Sauvignon Blanc Vendimia
-- Nocturna no salía ni con el texto perfecto):
-- 1. El núcleo de «Yllera Bodegas & Viñedos» era «yllera bodegas vinedos» y no
--    se reconocía la bodega en una etiqueta que solo dice «YLLERA». Se quitan
--    también «Bodegas», «Viñedos»… al final del nombre.
-- 2. «blanc», «noir», «rosé» son tan genéricos como «blanco»: «Sauvignon Blanc»
--    de cualquier bodega ya no cuenta como nombre propio.
-- 3. Desempate por longitud del nombre que aparece entero (ver identificar_etiqueta).

create or replace function public.nucleo_nombre_vino(nombre text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select btrim(regexp_replace(regexp_replace(
    ' ' || public.normalizar_busqueda(regexp_replace(nombre, '[^[:alnum:][:space:]]+', ' ', 'g')) || ' ',
    '\s(tinto|blanco|rosado|clarete|reserva|gran|crianza|joven|roble|barrica|fermentado|en|de|del|la|el|y|brut|nature|extra|seco|semi|semiseco|semidulce|dulce|cava|espumoso|vino|vendimia|tardia|cosecha|seleccion|especial|edicion|limitada|coleccion|premium|organic|organico|ecologico|eco|tempranillo|garnacha|verdejo|albarino|godello|macabeo|viura|airen|monastrell|bobal|mencia|syrah|blanc|blanca|noir|rose|merlot|cabernet|sauvignon|chardonnay|moscatel|xarel lo|xarello|parellada|graciano|mazuelo|carinena|tinta|fino|oloroso|amontillado|palo|cortado|manzanilla|pedro|ximenez|px|[0-9]+|[a-z])(?=\s)',
    ' ', 'g'), '\s+', ' ', 'g'))
$$;

create or replace function public.nucleo_nombre_bodega(nombre text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select case when length(public.nucleo_nombre_vino(x.n)) >= 3 then x.n else '' end
  from (
    select btrim(regexp_replace(regexp_replace(regexp_replace(
      public.normalizar_busqueda(regexp_replace(nombre, '[^[:alnum:][:space:]]+', ' ', 'g')),
      '^(bodegas?|celler|cellers|vinos|vins|vinedos|vinyes|grupo|familia|herederos de|hermanos|hnos|cooperativa|coop|cave|caves)\s+', ''),
      '\s+(s\s?a|s\s?l|s\s?l\s?u|sat|s coop|scl|sca)$', ''),
      -- «Yllera Bodegas & Viñedos», «Marqués de X Bodegas y Viñedos»: la marca va delante.
      '(\s+(bodegas?|vinedos|vinos|cellers?|winery|wines|y|e))+$', '')) as n
  ) x
$$;

-- Las columnas generadas no se recalculan solas al cambiar la función.
alter table public.vinos drop column etiqueta_nucleos;
alter table public.vinos
  add column etiqueta_nucleos text[] generated always as (public.nucleos_etiqueta_vino(nombre, alias)) stored;
alter table public.bodegas drop column nombre_nucleo;
alter table public.bodegas
  add column nombre_nucleo text generated always as (public.nucleo_nombre_bodega(nombre)) stored;
alter table public.bodega_nombres drop column nombre_nucleo;
alter table public.bodega_nombres
  add column nombre_nucleo text generated always as (public.nucleo_nombre_bodega(nombre)) stored;

create or replace function public.identificar_etiqueta(texto text, limite integer default 8)
returns table (
  vino_id uuid, vino_slug text, vino_nombre text, tipo public.tipo_vino,
  bodega_slug text, bodega_nombre text, bodega_reconocida boolean, puntuacion real
)
language plpgsql
stable
set search_path = ''
as $$
declare
  _t text := public.limpiar_texto_etiqueta(identificar_etiqueta.texto);
  _lim integer := least(greatest(coalesce(identificar_etiqueta.limite, 8), 1), 20);
begin
  if coalesce(length(_t), 0) < 3 then
    return;
  end if;

  return query
  with nucleos as (
    select b.id as bodega_id, b.nombre_nucleo as nucleo
    from public.bodegas b
    union all
    select n.bodega_id, n.nombre_nucleo
    from public.bodega_nombres n
  ),
  bodegas_en_texto as (
    select n.bodega_id, max(extensions.word_similarity(n.nucleo, _t)) as s
    from nucleos n
    where length(n.nucleo) >= 4
    group by n.bodega_id
    having max(extensions.word_similarity(n.nucleo, _t)) >= 0.75
  ),
  candidatos as (
    -- Vinos cuyo nombre aparece en el texto (sin contar la parte que es la marca).
    -- s: el nombre completo; sn: solo lo distintivo (vacío si es genérico).
    select v.id, v.bodega_id,
           coalesce((select max(extensions.word_similarity(nm, _t)) from unnest(v.etiqueta_nombres) nm where length(nm) >= 3), 0) as s,
           -- Desempate: entre nombres que aparecen enteros gana el más largo
           -- («Yllera Sauvignon Blanc Vendimia Nocturna» antes que «Yllera»).
           coalesce((select max(least(length(nm), 40) / 200.0) from unnest(v.etiqueta_nombres) nm
                     where length(nm) >= 3 and extensions.word_similarity(nm, _t) >= 0.9), 0) as largo,
           coalesce((select max(extensions.word_similarity(nu, _t)) from unnest(v.etiqueta_nucleos) nu where length(nu) >= 4), 0) as sn
    from public.vinos v
  ),
  puntuados as (
    select c.id, c.bodega_id, be.bodega_id is not null as con_bodega,
           (case when be.bodega_id is not null then 1.0 + be.s else 0 end
            + (c.s + c.largo) * case when be.bodega_id is not null then 1.0 else 0.8 end)::real as p,
           c.s
    from candidatos c
    left join bodegas_en_texto be on be.bodega_id = c.bodega_id
    -- Sin bodega reconocida, solo vinos con nombre propio que aparezca casi entero.
    where be.bodega_id is not null
       or (c.s >= 0.8 and c.sn >= 0.85)
  )
  select v.id, v.slug, v.nombre, v.tipo, b.slug, b.nombre, p.con_bodega, p.p
  from puntuados p
  join public.vinos v on v.id = p.id
  join public.bodegas b on b.id = p.bodega_id
  order by p.p desc, length(v.nombre), v.nombre, v.id
  limit _lim;
end;
$$;
