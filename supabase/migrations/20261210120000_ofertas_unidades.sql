-- Ofertas por caja: botellas por unidad de venta.
--
-- Hay bodegas que solo venden por caja (Berarte: «Crianza (Caja 6 bots.)», 89,40 €). Hasta ahora
-- el scraper descartaba esas ofertas porque `ofertas` no sabía cuántas botellas lleva cada una y una
-- caja de 6 × 75 cl habría pasado por el precio de una botella. Con `unidades` se guardan; los
-- precios «por botella» (precio desde, mapa, ficha de bodega, liquidez) siguen usando solo botellas
-- sueltas (`unidades = 1`). El comparador de la ficha las muestra aparte.

alter table public.ofertas
  add column if not exists unidades smallint not null default 1
    constraint ofertas_unidades_rango check (unidades between 1 and 48);

comment on column public.ofertas.unidades is
  'Botellas por unidad de venta (1 = botella suelta; 6 = caja de 6). Los precios por botella usan solo unidades = 1.';

-- Las funciones de precio filtran ya por formato (75 cl o el pedido): se añade «botella suelta» a
-- ese mismo filtro sin reescribirlas a mano.
do $$
declare
  f record;
  def text;
  nuevo text;
begin
  for f in
    select p.oid, p.proname
      from pg_proc p join pg_namespace s on s.oid = p.pronamespace
     where s.nspname = 'public'
       and p.proname in ('precio_desde_vino', 'precio_botella_bodega', 'mapa_bodegas_calculo', 'liquidez_precios')
  loop
    def := pg_get_functiondef(f.oid);
    if def like '%o.unidades = 1%' then
      continue;
    end if;
    nuevo := replace(def, 'o.formato_ml = coalesce(p_formato_ml, 750)', 'o.formato_ml = coalesce(p_formato_ml, 750) and o.unidades = 1');
    nuevo := replace(nuevo, 'o.formato_ml = 750', 'o.formato_ml = 750 and o.unidades = 1');
    -- liquidez_precios cuenta tiendas desde un CTE: el filtro de 75 cl va sobre su columna.
    nuevo := replace(nuevo, 'select o.vino_id, o.tienda_id, o.formato_ml', 'select o.vino_id, o.tienda_id, o.formato_ml, o.unidades');
    if nuevo = def then
      raise exception 'ofertas_unidades: % no tiene el filtro de formato esperado', f.proname;
    end if;
    execute nuevo;
  end loop;
end;
$$;
