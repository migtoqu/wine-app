-- Diario de catas: guardar_cata fallaba al insertar las filas hijas
-- («WITH ORDINALITY cannot be used with a column definition list»). La lista
-- de columnas va dentro de ROWS FROM(). Misma firma y permisos.

create or replace function public.guardar_cata(
  p_id       uuid,
  p_fecha    date,
  p_titulo   text,
  p_lugar    text,
  p_notas    text,
  p_bodegas  jsonb,
  p_vinos    jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if jsonb_typeof(coalesce(p_bodegas, '[]')) <> 'array' or jsonb_typeof(coalesce(p_vinos, '[]')) <> 'array' then
    raise exception 'formato_invalido' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.catas (fecha, titulo, lugar, notas)
    values (p_fecha, p_titulo, p_lugar, p_notas)
    returning id into v_id;
  else
    update public.catas set fecha = p_fecha, titulo = p_titulo, lugar = p_lugar, notas = p_notas
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'no_encontrada' using errcode = 'P0002';
    end if;
    delete from public.cata_bodegas where cata_id = v_id;
    delete from public.cata_vinos where cata_id = v_id;
  end if;

  insert into public.cata_bodegas (cata_id, bodega_id, nombre, orden)
  select v_id, b.bodega_id, b.nombre, (b.ord - 1)::smallint
    from rows from (jsonb_to_recordset(coalesce(p_bodegas, '[]')) as (bodega_id uuid, nombre text))
         with ordinality as b(bodega_id, nombre, ord);

  insert into public.cata_vinos (cata_id, vino_id, bodega_id, nombre, bodega_nombre, anio, comentario, valoracion, orden)
  select v_id, x.vino_id, x.bodega_id, x.nombre, x.bodega_nombre, x.anio, x.comentario, x.valoracion, (x.ord - 1)::smallint
    from rows from (jsonb_to_recordset(coalesce(p_vinos, '[]'))
                    as (vino_id uuid, bodega_id uuid, nombre text, bodega_nombre text, anio smallint,
                        comentario text, valoracion smallint))
         with ordinality as x(vino_id, bodega_id, nombre, bodega_nombre, anio, comentario, valoracion, ord);

  return v_id;
end
$$;

revoke execute on function public.guardar_cata(uuid, date, text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.guardar_cata(uuid, date, text, text, text, jsonb, jsonb) to authenticated;
