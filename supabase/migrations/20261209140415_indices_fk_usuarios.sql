-- Revocar o borrar una cuenta tardaba más que el statement_timeout (8 s):
-- el ON DELETE SET NULL de estas dos FK a auth.users recorría la tabla entera
-- (registros_fuente pesa ~66 MB) porque la columna no tenía índice.
-- Con los índices, borrar un usuario baja a ~0,3 s.

create index if not exists registros_fuente_decidido_por_idx
  on public.registros_fuente (decidido_por) where decidido_por is not null;
create index if not exists supresiones_creada_por_idx
  on public.supresiones (creada_por) where creada_por is not null;
