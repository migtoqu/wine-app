-- Escáner de botellas: identificar_etiqueta_v4 (texto).
--
-- Por qué: con la etiqueta de «Caminos Blancos» (Dominio Lubiano) leída sin un
-- solo error, la v3 devolvía ocho vinos de Protos y ninguno de Lubiano. La
-- D.O. impresa («Ribera del Duero») bastaba para dar por reconocida la bodega
-- «Protos B. Ribera Duero de Peñafiel», y un vino de una bodega reconocida
-- ganaba siempre a uno cuyo nombre estaba entero en la etiqueta.
--
-- Qué cambia:
--   1. Las palabras de una D.O. impresa en la etiqueta casi no cuentan (salvo
--      las de pago, que son el nombre de una bodega). La D.O. sí suma a los
--      vinos que la tienen y resta a los de otra.
--   2. No hay etapas: todos los vinos compiten con la misma puntuación, la
--      evidencia que aporta la etiqueta (suma del peso de las palabras del
--      vino y de su bodega que aparecen en ella, según lo raras que son) menos
--      lo que falta del nombre y las contradicciones (dice «Verdejo» y la
--      etiqueta «Sauvignon»).

create or replace function public.identificar_etiqueta_v4(texto text, limite integer default 60)
returns table (
  vino_id uuid, vino_slug text, vino_nombre text, tipo public.tipo_vino,
  bodega_slug text, bodega_nombre text, bodega_reconocida boolean, puntuacion real, cobertura real
)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- limpiar_texto_etiqueta() recorta a 2000 caracteres: varias lecturas de la
  -- misma foto caben de sobra.
  _t text := public.limpiar_texto_etiqueta(identificar_etiqueta_v4.texto);
  _lim integer := least(greatest(coalesce(identificar_etiqueta_v4.limite, 60), 1), 100);
  _nv real := (select count(*) from public.vinos)::real;
begin
  if coalesce(length(_t), 0) < 3 then
    return;
  end if;

  return query
  with
  clases(w, c) as materialized (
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
  tt as materialized (
    select distinct w from unnest(string_to_array(_t, ' ')) w where length(w) >= 3
  ),
  vt as materialized (
    select v.id as vino_id, v.bodega_id, n.i, w.tok
    from public.vinos v
    cross join lateral unnest(v.etiqueta_nombres) with ordinality as n(nm, i)
    cross join lateral (
      select distinct x as tok from unnest(string_to_array(n.nm, ' ')) x where length(x) >= 3
    ) w
  ),
  bt as materialized (
    select nb.bodega_id, nb.nucleo, w.tok
    from (
      select b.id as bodega_id, b.nombre_nucleo as nucleo from public.bodegas b where length(b.nombre_nucleo) >= 3
      union
      select n.bodega_id, n.nombre_nucleo from public.bodega_nombres n where length(n.nombre_nucleo) >= 3
    ) nb
    cross join lateral (
      select distinct x as tok from unnest(string_to_array(nb.nucleo, ' ')) x where length(x) >= 3
    ) w
  ),
  -- Vocabulario con lo rara que es cada palabra. Las de bodega cuentan por
  -- cuántas bodegas la llevan: «dominio» o «castillo» no distinguen nada.
  vocab as materialized (
    select x.tok, greatest(ln(_nv / sum(x.df)) + 0.5, 0.3)::real as idf
    from (
      select vt.tok, count(distinct vt.vino_id) as df from vt group by vt.tok
      union all
      select bt.tok, 4 * count(distinct bt.bodega_id) from bt group by bt.tok
    ) x
    group by x.tok
  ),
  nuevas as materialized (
    select tt.w from tt where not exists (select 1 from vocab e where e.tok = tt.w)
  ),
  -- Palabras del catálogo que hay en la etiqueta: exactas o, si lo leído no
  -- existe tal cual, corregidas (erratas, palabras cortadas o pegadas).
  pres0 as materialized (
    select x.tok, max(x.s)::real as s
    from (
      select vc.tok, 1.0 as s from vocab vc join tt on tt.w = vc.tok
      union all
      select vc.tok, extensions.similarity(vc.tok, n.w)
      from nuevas n
      join vocab vc
        on length(n.w) >= 5 and length(vc.tok) between length(n.w) - 2 and length(n.w) + 2
       and extensions.similarity(vc.tok, n.w) >= 0.45
      union all
      select vc.tok, 0.9 * length(n.w) / length(vc.tok)
      from nuevas n
      join vocab vc
        on length(n.w) >= 5 and length(vc.tok) > length(n.w) and length(n.w) >= 0.6 * length(vc.tok)
       and strpos(vc.tok, n.w) > 0
      union all
      select vc.tok, 0.85
      from nuevas n
      join vocab vc
        on length(n.w) >= 7 and length(vc.tok) >= 4 and length(n.w) > length(vc.tok)
       and strpos(n.w, vc.tok) > 0
    ) x
    group by x.tok
  ),
  -- Palabras de las D.O. que salen enteras en la etiqueta. Fuera las que solo
  -- usan unas pocas bodegas (vinos de pago: ahí la D.O. es el nombre).
  do_leidas as materialized (
    select d.id, d.toks
    from (
      select d.id, string_to_array(public.limpiar_texto_etiqueta(d.nombre), ' ') as toks
      from public.denominaciones d
      where (select count(distinct v.bodega_id) from public.vinos v where v.denominacion_id = d.id) >= 5
    ) d
    where not exists (
      select 1 from unnest(d.toks) t
      where length(t) >= 3 and not exists (select 1 from pres0 p where p.tok = t and p.s >= 0.5)
    )
  ),
  zonas as materialized (
    select distinct z.tok from do_leidas d cross join lateral unnest(d.toks) as z(tok) where length(z.tok) >= 3
  ),
  -- peso: lo que aporta la palabra si está en la etiqueta.
  pres as materialized (
    select p.tok, p.s,
           (vc.idf * p.s * p.s * case when z.tok is null then 1 else 0.1 end)::real as peso
    from pres0 p
    join vocab vc on vc.tok = p.tok
    left join zonas z on z.tok = p.tok
  ),
  -- Mejor nombre de cada bodega frente a la etiqueta.
  bod as materialized (
    select distinct on (x.bodega_id) x.bodega_id, x.nucleo, x.e, x.falta, x.cov
    from (
      select bt.bodega_id, bt.nucleo,
             coalesce(sum(p.peso), 0) as e,
             sum(vc.idf) filter (where p.tok is null) as falta,
             coalesce(sum(p.peso), 0) / sum(vc.idf) as cov
      from bt
      join vocab vc on vc.tok = bt.tok
      left join pres p on p.tok = bt.tok
      group by bt.bodega_id, bt.nucleo
      having bool_or(p.tok is not null)
    ) x
    order by x.bodega_id, x.e - 0.15 * coalesce(x.falta, 0) desc, x.nucleo
  ),
  cand as materialized (
    select vt.vino_id, vt.bodega_id, vt.i, vt.tok, vc.idf, p.s, p.peso,
           exists (
             select 1 from bt where bt.bodega_id = vt.bodega_id and bt.nucleo = b.nucleo and bt.tok = vt.tok
           ) as en_bodega
    from vt
    join vocab vc on vc.tok = vt.tok
    left join pres p on p.tok = vt.tok
    left join bod b on b.bodega_id = vt.bodega_id
    where b.e >= 2
       or vt.vino_id in (select x.vino_id from vt x join pres px on px.tok = x.tok where px.peso >= 1.5)
  ),
  clases_leidas as materialized (
    select p.tok, cl.c from pres p join clases cl on cl.w = p.tok where p.s >= 0.8
  ),
  por_nombre as materialized (
    select c.vino_id, c.bodega_id, c.i,
           coalesce(sum(c.peso) filter (where not c.en_bodega), 0) as e,
           -- Lo que falta del nombre: resta poco, porque el OCR se deja palabras.
           coalesce(sum(c.idf * (1 - coalesce(c.s, 0)) * case when c.en_bodega then 0.3 else 1 end), 0) as falta,
           coalesce(sum(c.peso), 0) / nullif(sum(c.idf), 0) as cov,
           -- Palabras de una clase (uva, color, crianza, azúcar) que contradicen
           -- a la etiqueta, y las que la etiqueta dice y el nombre calla.
           count(*) filter (where cl.c is not null and c.s is null and exists (
             select 1 from clases_leidas l where l.c = cl.c
               and not (l.tok = any (string_to_array(v.nm, ' ')))))
           -- «Reserva» y «Gran Reserva» son vinos distintos.
           + case when bool_or(c.tok = 'reserva' and c.s >= 0.8)
                   and bool_or(c.tok = 'gran') is distinct from ('gran' = any (string_to_array(_t, ' ')))
                  then 0.5 else 0 end as contra
    from cand c
    join lateral (select vv.etiqueta_nombres[c.i] as nm from public.vinos vv where vv.id = c.vino_id) v on true
    left join clases cl on cl.w = c.tok
    group by c.vino_id, c.bodega_id, c.i
  ),
  puntuados as (
    select distinct on (pn.vino_id) pn.vino_id, pn.bodega_id, b.cov as cov_b, pn.cov,
           pn.e + coalesce(b.e, 0) - 0.3 * pn.falta - 0.08 * coalesce(b.falta, 0) - 3 * pn.contra
             -- La D.O. impresa no dice de qué bodega es, pero sí confirma o
             -- descarta: un vino de Jerez no lleva «Ribera del Duero».
             + case when v.denominacion_id is null or not exists (select 1 from do_leidas) then 0
                    when v.denominacion_id in (select d.id from do_leidas d) then 2
                    else -2 end as p
    from por_nombre pn
    join public.vinos v on v.id = pn.vino_id
    left join bod b on b.bodega_id = pn.bodega_id
    order by pn.vino_id, 5 desc, pn.i
  )
  select v.id, v.slug, v.nombre, v.tipo, b.slug, b.nombre,
         coalesce(pu.cov_b, 0) >= 0.6, pu.p::real, coalesce(pu.cov, 0)::real
  from puntuados pu
  join public.vinos v on v.id = pu.vino_id
  join public.bodegas b on b.id = pu.bodega_id
  where pu.p > 0
  order by pu.p desc, pu.cov desc, length(v.nombre), v.nombre, v.id
  limit _lim;
end;
$$;

revoke all on function public.identificar_etiqueta_v4(text, integer) from public, anon;
grant execute on function public.identificar_etiqueta_v4(text, integer) to authenticated;
