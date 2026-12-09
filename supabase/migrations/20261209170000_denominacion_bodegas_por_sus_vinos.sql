-- D.O. de las bodegas que no tienen ninguna, deducida de sus vinos (2026-12-09).
--
-- Las bodegas que llegan solo por premios (Decanter, Concours Mondial, Wine Spectator…) no traen D.O.:
-- Terras Gauda o Quinta Couselo salían sin D.O. aunque todos sus vinos son Rías Baixas, y no aparecían
-- al filtrar por D.O. La D.O. es de cada vino; la bodega solo hereda una cuando todos sus vinos con D.O.
-- están en la misma. Si hay vinos de varias (un grupo con bodegas en Rías Baixas y en Ribera), no se
-- deduce nada: comprar una bodega en otra D.O. no cambia la D.O. de nadie.
--
-- Solo toca bodegas sin ninguna D.O.: nunca cambia una que ya tiene ni la que el admin haya puesto.
-- Idempotente; se llama al aplicar la migración y cada semana (los premios crean bodegas nuevas).

create or replace function public.derivar_denominacion_bodegas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  insert into public.bodega_denominaciones (bodega_id, denominacion_id, principal)
  select v.bodega_id, min(v.denominacion_id::text)::uuid, true
  from public.vinos v
  where v.denominacion_id is not null
    and not exists (select 1 from public.bodega_denominaciones bd where bd.bodega_id = v.bodega_id)
  group by v.bodega_id
  having count(distinct v.denominacion_id) = 1
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end
$$;

revoke execute on function public.derivar_denominacion_bodegas() from public, anon, authenticated;

select public.derivar_denominacion_bodegas();

select cron.schedule('derivar-denominacion-bodegas', '15 5 * * 1', $$select public.derivar_denominacion_bodegas()$$);
