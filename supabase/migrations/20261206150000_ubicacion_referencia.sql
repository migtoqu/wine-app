-- Ubicación de referencia del usuario (Fase 2): un punto aproximado (redondeado
-- a 0,01°, ≈1 km) que el mapa usa para «cerca de mí» sin volver a pedir la
-- geolocalización. El nombre es el municipio de la bodega más cercana, que
-- calcula la app; no se usa ningún servicio externo de geocodificación.
alter table public.perfiles
  add column ubicacion_lat numeric(5, 2),
  add column ubicacion_lng numeric(6, 2),
  add column ubicacion_nombre text,
  add constraint perfiles_ubicacion_check check (
    (ubicacion_lat is null) = (ubicacion_lng is null)
    and (ubicacion_lat is not null or ubicacion_nombre is null)
  ),
  add constraint perfiles_ubicacion_lat_check check (ubicacion_lat between -90 and 90),
  add constraint perfiles_ubicacion_lng_check check (ubicacion_lng between -180 and 180),
  add constraint perfiles_ubicacion_nombre_check check (char_length(ubicacion_nombre) <= 120);
