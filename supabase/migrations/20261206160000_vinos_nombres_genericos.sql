-- Vinos con nombre genérico creados por Decanter («Brut Nature», «Fermentado en
-- Barrica», «Edición Limitada»…): se les antepone la marca de la bodega
-- («Campillo Fermentado en Barrica»). El nombre anterior queda en `alias`, que
-- los scrapers usan al emparejar para no volver a crear el vino; y la
-- procedencia del nombre pasa a «admin» para que ninguna carga lo revierta.
-- El slug no cambia (los enlaces siguen funcionando).

alter table public.vinos
  add column alias text[] not null default '{}',
  add constraint vinos_alias_check check (cardinality(alias) <= 20);

create temp table _renombres on commit drop as
with dec as (
  select v.id, v.nombre, v.bodega_id, b.nombre as bodega
  from public.vinos v
  join public.bodegas b on b.id = v.bodega_id
  join public.fuentes f on f.id = v.fuente_id
  where f.slug ilike '%decanter%'
),
tok as (
  select d.id, t
  from dec d, regexp_split_to_table(lower(public.f_unaccent(d.nombre)), '[^a-z0-9]+') t
),
genericos as (
  select id
  from tok
  group by id
  having bool_and(t = '' or t = any (array[
    'blanco','blanc','tinto','negre','rosado','rosat','rose','crianza','reserva','gran','grand','barrica',
    'fermentado','fermentat','en','bota','roble','joven','brut','nature','extra','autor','edicion','edition',
    'limitada','seleccion','seleccio','selection','cosecha','vendimia','tardia','seco','sec','dulce','semi',
    'semidulce','semiseco','tempranillo','verdejo','garnacha','garnatxa','albarino','godello','mencia',
    'monastrell','bobal','syrah','merlot','cabernet','sauvignon','chardonnay','macabeo','xarel','lo','la',
    'xarello','parellada','viura','graciano','mazuelo','carinena','malvasia','moscatel','pedro','ximenez','px',
    'vino','de','del','el','y','i','old','vines','vinas','viejas','vinyes','velles','cepas','single','vineyard',
    'finca','clasico','classic','premium','especial','cuvee','organic','organic','ecologico','ecologica',
    'tradicional','blanca','tinta','fina','pais','petit','verdot','pinot','noir','gewurztraminer','viognier',
    'tintorera','treixadura','prieto','picudo','cencibel','airen','lias','sobre','sur','con','reserve',
    'barrel','aged','fermented']))
    and not bool_or(t ~ '[0-9]')
),
marcas as (
  select d.*,
    regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      coalesce(substring(d.bodega from '\(([^)]+)\)'), d.bodega),
      '^(Bodegas y Viñedos|Bodega y Viñedos|Viñedos y Bodegas|Bodegas|Bodega|Bodegues|Cavas|Cava|Celler|Grupo|Coop\.|Vinos)\s+', '', 'i'),
      '\s+(Bodegas y Viñedos|Viñedos y Bodegas|Bodegas|Bodega)$', '', 'i'),
      ',?\s+(S\.A\.|S\.L\.|SA|SL)$', ''),
      '\s+[-–]\s+.*$', '') as m0
  from dec d
  join genericos g on g.id = d.id
),
marcas2 as (
  select m.*,
    replace(replace(
      case when m.m0 = upper(m.m0) then initcap(m.m0) else m.m0 end,
      ' De ', ' de '), ' Del ', ' del ') as m1
  from marcas m
)
select m.id, m.nombre as viejo, upper(left(m.m1, 1)) || substr(m.m1, 2) || ' ' || m.nombre as nuevo
from marcas2 m
where length(btrim(m.m1)) >= 3
  and m.m1 !~* '^(y|i|de|del)\s'
  -- Sin homónimo en la bodega (si ya existe, es un duplicado que se funde desde el admin).
  and not exists (
    select 1 from public.vinos o
    where o.bodega_id = m.bodega_id and o.id <> m.id
      and lower(public.f_unaccent(o.nombre)) = lower(public.f_unaccent(upper(left(m.m1, 1)) || substr(m.m1, 2) || ' ' || m.nombre))
  );

update public.vinos v
set alias = array_append(v.alias, r.viejo), nombre = r.nuevo
from _renombres r
where v.id = r.id;

insert into public.procedencia_campos (entidad_tipo, entidad_id, campo, origen, fuente_id, registro_id, url, observado_en)
select 'vino', r.id, 'nombre', 'admin', null, null, null, now()
from _renombres r
on conflict (entidad_tipo, entidad_id, campo) do update
  set origen = 'admin', fuente_id = null, registro_id = null, url = null, observado_en = excluded.observado_en;
