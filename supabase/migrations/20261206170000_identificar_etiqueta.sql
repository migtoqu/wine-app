-- Texto de una etiqueta leído con OCR → solo las palabras que pueden nombrar
-- la bodega o el vino (fuera la letra pequeña habitual, volúmenes y años).
create or replace function public.limpiar_texto_etiqueta(t text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select btrim(regexp_replace(regexp_replace(
    ' ' || public.normalizar_busqueda(regexp_replace(left(t, 2000), '[^[:alnum:][:space:]]+', ' ', 'g')) || ' ',
    '\s(bodegas?|vinos?|vinicola|denominacion|origen|calificada|protegida|indicacion|geografica|embotellado|embotellador|elaborado|propiedad|por|para|en|la|el|los|las|del|de|y|e|a|contiene|sulfitos|alc|vol|cl|ml|litros?|espana|spain|product|producto|of|wine|s\s?a|s\s?l|s\s?l\s?u|reg|rs|ra|[0-9]+(cl|ml|l)?|[a-z0-9])(?=\s)',
    ' ', 'g'), '\s+', ' ', 'g'))
$$;

-- Nombre de un vino sin las palabras que comparten miles de vinos (tipo,
-- crianza, uvas habituales…): lo que queda es lo que lo distingue.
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
    '\s(tinto|blanco|rosado|clarete|reserva|gran|crianza|joven|roble|barrica|fermentado|en|de|del|la|el|y|brut|nature|extra|seco|semi|semiseco|semidulce|dulce|cava|espumoso|vino|vendimia|tardia|cosecha|seleccion|especial|edicion|limitada|coleccion|premium|organic|organico|ecologico|eco|tempranillo|garnacha|verdejo|albarino|godello|macabeo|viura|airen|monastrell|bobal|mencia|syrah|merlot|cabernet|sauvignon|chardonnay|moscatel|xarel lo|xarello|parellada|graciano|mazuelo|carinena|tinta|fino|oloroso|amontillado|palo|cortado|manzanilla|pedro|ximenez|px|[0-9]+|[a-z])(?=\s)',
    ' ', 'g'), '\s+', ' ', 'g'))
$$;


-- Núcleo del nombre de una bodega: sin «Bodegas», «Celler», «S.L.»… Vacío si
-- solo quedan palabras genéricas (hay nombres alternativos como «Tinto»).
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
    select btrim(regexp_replace(regexp_replace(
      public.normalizar_busqueda(regexp_replace(nombre, '[^[:alnum:][:space:]]+', ' ', 'g')),
      '^(bodegas?|celler|cellers|vinos|vins|vinedos|vinyes|grupo|familia|herederos de|hermanos|hnos|cooperativa|coop|cave|caves)\s+', ''),
      '\s+(s\s?a|s\s?l|s\s?l\s?u|sat|s coop|scl|sca)$', '')) as n
  ) x
$$;

-- Nombres ya normalizados, para no recalcularlos en cada lectura de etiqueta
-- (con 10.000 vinos, de 3 s a ~0,1 s). Se mantienen solos.
create or replace function public.nombres_etiqueta_vino(nombre text, alias text[])
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(array_agg(public.normalizar_busqueda(regexp_replace(n, '[^[:alnum:][:space:]]+', ' ', 'g'))), '{}')
  from unnest(array[nombre] || coalesce(alias, '{}')) as n
  where n is not null
$$;

create or replace function public.nucleos_etiqueta_vino(nombre text, alias text[])
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(array_agg(public.nucleo_nombre_vino(n)), '{}')
  from unnest(array[nombre] || coalesce(alias, '{}')) as n
  where n is not null
$$;

alter table public.vinos
  add column etiqueta_nombres text[] generated always as (public.nombres_etiqueta_vino(nombre, alias)) stored,
  add column etiqueta_nucleos text[] generated always as (public.nucleos_etiqueta_vino(nombre, alias)) stored;
alter table public.bodegas
  add column nombre_nucleo text generated always as (public.nucleo_nombre_bodega(nombre)) stored;
alter table public.bodega_nombres
  add column nombre_nucleo text generated always as (public.nucleo_nombre_bodega(nombre)) stored;

-- Reconocimiento de botellas: a partir del texto de la etiqueta (OCR en el
-- navegador) devuelve los vinos más probables. Una bodega cuenta si su nombre
-- (o uno alternativo) aparece casi entero en el texto; un vino puntúa por su
-- nombre (o alias) en el texto, y mucho más si además aparece su bodega.
-- Recorre el catálogo entero (word_similarity en este sentido no usa índice):
-- ~10.000 vinos, ~0,1 s, y solo se llama a petición del usuario.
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
           coalesce((select max(extensions.word_similarity(nu, _t)) from unnest(v.etiqueta_nucleos) nu where length(nu) >= 4), 0) as sn
    from public.vinos v
  ),
  puntuados as (
    select c.id, c.bodega_id, be.bodega_id is not null as con_bodega,
           (case when be.bodega_id is not null then 1.0 + be.s else 0 end
            + c.s * case when be.bodega_id is not null then 1.0 else 0.8 end)::real as p,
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

revoke all on function public.identificar_etiqueta(text, integer) from public, anon;
grant execute on function public.identificar_etiqueta(text, integer) to authenticated;
