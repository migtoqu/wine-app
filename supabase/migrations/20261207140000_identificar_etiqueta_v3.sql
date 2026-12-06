-- Reconocimiento de etiquetas, tercera vía (prototipo; la app sigue usando
-- identificar_etiqueta). Banco de pruebas en scripts/escaner-benchmark y
-- resultados en docs/research/escaner-algoritmos.md.
--
-- Búsqueda en tres etapas sobre palabras, no sobre la cadena entera:
-- 0. Palabras del texto (OCR o lo que devuelva un modelo de visión) corregidas
--    contra el vocabulario del catálogo: «sauvlgnon» → «sauvignon». Cada
--    palabra del catálogo pesa por lo rara que es (idf): «nocturna» mucho más
--    que «tinto».
-- 1. Bodegas: las 5 que mejor encajan por su nombre, sus nombres alternativos
--    o su marca (palabra que comparte buena parte de sus vinos, p. ej. «Yllera»
--    en la bodega «Grupo Yllera»).
-- 2. Vinos de esas bodegas, puntuados por cobertura en los dos sentidos:
--    cuánto del nombre del vino está en la etiqueta y cuánto de lo distintivo
--    de la etiqueta explica el nombre; y penalizando lo que la contradice
--    (dice «Verdejo» y la etiqueta «Sauvignon»; «Crianza» y la etiqueta
--    «Reserva»).
-- 3. Búsqueda global por nombre para cuando no sale la bodega (solo vinos con
--    casi todo el nombre en la etiqueta).
-- Se fusionan las dos listas. pistas (opcional, de un modelo de visión):
-- {bodega, nombre, variedades[], denominacion, tipo, anada}; la bodega pesa
-- en la etapa 1 y tipo y D.O. suben o bajan la puntuación.

create or replace function public.identificar_etiqueta_v3(texto text, pistas jsonb default null, limite integer default 8)
returns table (
  vino_id uuid, vino_slug text, vino_nombre text, tipo public.tipo_vino,
  bodega_slug text, bodega_nombre text, bodega_reconocida boolean, puntuacion real, etapa text
)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
declare
  _p jsonb := case when jsonb_typeof(identificar_etiqueta_v3.pistas) = 'object' then identificar_etiqueta_v3.pistas else '{}'::jsonb end;
  _variedades text := (
    select string_agg(x, ' ')
    from jsonb_array_elements_text(case when jsonb_typeof(_p -> 'variedades') = 'array' then _p -> 'variedades' else '[]'::jsonb end) x
  );
  _t text := public.limpiar_texto_etiqueta(left(concat_ws(' ',
    identificar_etiqueta_v3.texto, _p ->> 'bodega', _p ->> 'nombre', _variedades, _p ->> 'denominacion', _p ->> 'tipo'), 4000));
  _pb text := nullif(public.nucleo_nombre_bodega(coalesce(_p ->> 'bodega', '')), '');
  _pn text := nullif(public.normalizar_busqueda(regexp_replace(coalesce(_p ->> 'nombre', ''), '[^[:alnum:][:space:]]+', ' ', 'g')), '');
  _tipo text := lower(_p ->> 'tipo');
  _do text := nullif(public.normalizar_busqueda(coalesce(_p ->> 'denominacion', '')), '');
  _lim integer := least(greatest(coalesce(identificar_etiqueta_v3.limite, 8), 1), 20);
  _nv real := (select count(*) from public.vinos)::real;
begin
  if coalesce(length(_t), 0) < 3 then
    return;
  end if;

  return query
  with
  -- Palabras que, si el nombre del vino dice una y la etiqueta otra de la misma
  -- clase, lo contradicen.
  clases(w, c) as (
    select w, 'variedad' from unnest(array[
      'tempranillo','garnacha','garnatxa','verdejo','albarino','godello','macabeo','viura','airen',
      'monastrell','bobal','mencia','syrah','merlot','cabernet','sauvignon','chardonnay','moscatel',
      'xarello','parellada','graciano','mazuelo','carinena','riesling','gewurztraminer','malbec','pinot',
      'treixadura','loureiro','malvasia','prieto','picudo','tintilla','verdot','palomino','hondarrabi']) w
    union all
    select w, 'color' from unnest(array['tinto','blanco','rosado','rose','clarete']) w
    union all
    select w, 'crianza' from unnest(array['crianza','reserva','roble','joven','barrica']) w
    union all
    select w, 'azucar' from unnest(array['brut','nature','seco','semiseco','semidulce','dulce']) w
  ),
  tt as (
    select distinct w from unnest(string_to_array(_t, ' ')) w where length(w) >= 3
  ),
  -- Palabras de los nombres de todos los vinos (i: nombre o alias).
  vt as (
    select v.id as vino_id, v.bodega_id, n.i, w.tok
    from public.vinos v
    cross join lateral unnest(v.etiqueta_nombres) with ordinality as n(nm, i)
    cross join lateral (
      select distinct x as tok from unnest(string_to_array(n.nm, ' ')) x where length(x) >= 3
    ) w
  ),
  nombres_bodega as (
    select b.id as bodega_id, b.nombre_nucleo as nucleo from public.bodegas b where length(b.nombre_nucleo) >= 3
    union
    select n.bodega_id, n.nombre_nucleo from public.bodega_nombres n where length(n.nombre_nucleo) >= 3
  ),
  bt as (
    select nb.bodega_id, nb.nucleo, w.tok
    from nombres_bodega nb
    cross join lateral (
      select distinct x as tok from unnest(string_to_array(nb.nucleo, ' ')) x where length(x) >= 3
    ) w
  ),
  -- Vocabulario: palabras de nombres de vino (df: en cuántos vinos están) y de
  -- bodegas (las que no salen en ningún vino cuentan como rarísimas).
  vocab as (
    select x.tok, max(x.df) as df, (ln(_nv / max(x.df)) + 0.5)::real as idf
    from (
      select vt.tok, count(distinct vt.vino_id) as df from vt group by vt.tok
      union all
      select distinct bt.tok, 1 from bt
    ) x
    group by x.tok
  ),
  -- 0. Palabras del catálogo presentes en el texto: exactas, o parecidas si la
  -- palabra leída no existe tal cual en el catálogo (error de OCR).
  pres as (
    select x.tok, max(x.s)::real as s
    from (
      select vc.tok, 1.0 as s from vocab vc join tt on tt.w = vc.tok
      union all
      select vc.tok, extensions.similarity(vc.tok, tt.w)
      from tt
      join vocab vc
        on length(tt.w) >= 5 and length(vc.tok) between length(tt.w) - 2 and length(tt.w) + 2
       and extensions.similarity(vc.tok, tt.w) >= 0.5
      where not exists (select 1 from vocab e where e.tok = tt.w)
      union all
      -- Palabra cortada por el OCR: «onjardi» → «monjardin».
      select vc.tok, 0.85
      from tt
      join vocab vc
        on length(tt.w) >= 5 and length(vc.tok) > length(tt.w) and length(tt.w) >= 0.6 * length(vc.tok)
       and strpos(vc.tok, tt.w) > 0
      where not exists (select 1 from vocab e where e.tok = tt.w)
      union all
      -- Palabras pegadas: «verdejorose» → «verdejo», «rose».
      select vc.tok, 0.85
      from tt
      join vocab vc
        on length(tt.w) >= 7 and length(vc.tok) >= 4 and length(tt.w) > length(vc.tok)
       and strpos(tt.w, vc.tok) > 0
      where not exists (select 1 from vocab e where e.tok = tt.w)
    ) x
    group by x.tok
  ),
  -- 1. Bodegas: cobertura de las palabras de su nombre (pesadas por rareza),
  -- con al menos una palabra de 4+ letras clara; o el nombre entero parecido
  -- (word_similarity); o la bodega que da el modelo de visión; o su marca.
  bod_tok as (
    select bt.bodega_id, bt.nucleo,
           sum(vc.idf * coalesce(p.s, 0)) / sum(vc.idf) as cov,
           bool_or(p.s >= 0.8 and length(bt.tok) >= 4) as ancla
    from bt
    join vocab vc on vc.tok = bt.tok
    left join pres p on p.tok = bt.tok
    group by bt.bodega_id, bt.nucleo
  ),
  vinos_bodega as (
    select vt.bodega_id, count(distinct vt.vino_id) as nv from vt group by vt.bodega_id
  ),
  marcas as (
    select vt.bodega_id, vt.tok
    from vt
    join vinos_bodega vb on vb.bodega_id = vt.bodega_id
    join vocab vc on vc.tok = vt.tok
    where vb.nv >= 2 and length(vt.tok) >= 4
      and vt.tok not in (select w from clases)
    group by vt.bodega_id, vt.tok, vb.nv, vc.df
    having count(distinct vt.vino_id) >= greatest(2, 0.4 * vb.nv)
       and count(distinct vt.vino_id) * 3 >= vc.df
  ),
  bod as (
    select x.bodega_id, max(x.s)::real as s
    from (
      select bk.bodega_id, bk.cov as s from bod_tok bk where bk.ancla
      union all
      select nb.bodega_id, extensions.word_similarity(nb.nucleo, _t)
      from nombres_bodega nb where length(nb.nucleo) >= 4
      union all
      select nb.bodega_id, greatest(extensions.similarity(nb.nucleo, _pb), extensions.word_similarity(nb.nucleo, _pb)) * 1.1
      from nombres_bodega nb where _pb is not null
      union all
      select m.bodega_id, p.s * 0.95 from marcas m join pres p on p.tok = m.tok
    ) x
    group by x.bodega_id
    having max(x.s) >= 0.6
    order by max(x.s) desc
    limit 5
  ),
  -- 2 y 3. Candidatos: vinos de esas bodegas, y del resto los que tienen en el
  -- texto alguna palabra rara de su nombre.
  cand_vinos as (
    select distinct vt.vino_id, 2 as etapa from vt join bod on bod.bodega_id = vt.bodega_id
    union
    select distinct vt.vino_id, 3
    from vt
    join pres p on p.tok = vt.tok and p.s >= 0.7
    join vocab vc on vc.tok = vt.tok and vc.df <= greatest(1, _nv / 33)
    where vt.bodega_id not in (select bodega_id from bod)
      and vt.tok not in (select w from clases)
  ),
  -- eb: la palabra es del nombre de la bodega del vino («Eguren Ugarte
  -- Garnacha»): no distingue entre los vinos de la bodega.
  cand as (
    select vt.vino_id, vt.bodega_id, vt.i, vt.tok, cv.etapa,
           exists (select 1 from bt where bt.bodega_id = vt.bodega_id and bt.tok = vt.tok) as eb
    from vt join cand_vinos cv on cv.vino_id = vt.vino_id
  ),
  -- Palabras distintivas del texto que algún candidato de la etapa podría
  -- explicar (en la etapa 2, sin las del nombre de la bodega).
  tset as (
    select distinct c.etapa, p.tok, p.s * vc.idf as peso
    from cand c join pres p on p.tok = c.tok join vocab vc on vc.tok = c.tok
    where c.etapa = 3 or not c.eb
  ),
  tden as (select etapa, sum(peso) as den from tset group by etapa),
  tcls as (
    select p.tok, cl.c from pres p join clases cl on cl.w = p.tok where p.s >= 0.8
  ),
  contra as (
    select c.vino_id, c.i, count(*) as n
    from cand c
    join clases cl on cl.w = c.tok
    where not exists (select 1 from pres p where p.tok = c.tok and p.s >= 0.8)
      and exists (
        select 1 from tcls t
        where t.c = cl.c
          and not exists (select 1 from cand c2 where c2.vino_id = c.vino_id and c2.i = c.i and c2.tok = t.tok)
      )
    group by c.vino_id, c.i
  ),
  por_nombre as (
    select c.vino_id, c.bodega_id, c.i, c.etapa,
           sum(vc.idf * coalesce(p.s, 0)) / nullif(sum(vc.idf), 0) as cov_v,
           coalesce(sum(vc.idf * p.s) filter (where c.etapa = 3 or not c.eb), 0) / nullif(max(td.den), 0) as cov_t
    from cand c
    join vocab vc on vc.tok = c.tok
    left join pres p on p.tok = c.tok
    left join tden td on td.etapa = c.etapa
    group by c.vino_id, c.bodega_id, c.i, c.etapa
  ),
  puntuados as (
    select pn.vino_id, pn.bodega_id, pn.etapa,
           (case when pn.etapa = 2 then 1.5 * b.s + pn.cov_v + pn.cov_t
                 else 0.9 * (pn.cov_v + pn.cov_t) end
            - 0.7 * coalesce(ct.n, 0)
            -- El nombre que da el modelo de visión, entero, frente al del vino.
            + case when _pn is null then 0
                   else 0.6 * extensions.similarity(v.etiqueta_nombres[pn.i], _pn) end
            + case when _tipo is null then 0 when v.tipo::text = _tipo then 0.3 else -0.3 end
            + case when _do is not null and d.nombre is not null
                    and extensions.similarity(public.normalizar_busqueda(d.nombre), _do) >= 0.5 then 0.2 else 0 end
           )::real as p
    from por_nombre pn
    join public.vinos v on v.id = pn.vino_id
    left join public.denominaciones d on d.id = v.denominacion_id
    left join bod b on b.bodega_id = pn.bodega_id
    left join contra ct on ct.vino_id = pn.vino_id and ct.i = pn.i
    where pn.etapa = 2 or pn.cov_v >= 0.7
  ),
  mejor as (
    select distinct on (pu.vino_id) pu.vino_id, pu.bodega_id, pu.etapa, pu.p
    from puntuados pu
    order by pu.vino_id, pu.p desc
  )
  select v.id, v.slug, v.nombre, v.tipo, b.slug, b.nombre,
         m.bodega_id in (select bodega_id from bod), m.p,
         case m.etapa when 2 then 'bodega' else 'nombre' end
  from mejor m
  join public.vinos v on v.id = m.vino_id
  join public.bodegas b on b.id = m.bodega_id
  order by m.p desc, length(v.nombre), v.nombre, v.id
  limit _lim;
end;
$$;

revoke all on function public.identificar_etiqueta_v3(text, jsonb, integer) from public, anon;
grant execute on function public.identificar_etiqueta_v3(text, jsonb, integer) to authenticated;

-- El banco de pruebas consulta producción con `supabase db query --read-only`,
-- que entra como supabase_read_only_user: puede leer todas las tablas pero no
-- ejecutar estas funciones (se quitaron a public). Son de solo lectura (stable).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_read_only_user') then
    grant execute on function
      public.identificar_etiqueta(text, integer),
      public.identificar_etiqueta_v3(text, jsonb, integer),
      public.limpiar_texto_etiqueta(text),
      public.normalizar_busqueda(text),
      public.nucleo_nombre_bodega(text),
      public.nucleo_nombre_vino(text)
    to supabase_read_only_user;
  end if;
end;
$$;
