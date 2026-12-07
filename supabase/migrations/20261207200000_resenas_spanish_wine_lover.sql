-- Reseñas de Spanish Wine Lover (scrapers/fuentes/spanish-wine-lover). Este medio da la bodega aparte del
-- vino: se guarda en `productor` para reemparejar las reseñas pendientes en cada ejecución sin volver a
-- pedir su ficha. Wine Anorak la deja vacía (el productor va dentro del nombre).

alter table public.resenas_externas add column if not exists productor text;
comment on column public.resenas_externas.productor is
  'Bodega tal como la da el medio cuando la separa del vino («Cía. de Vinos Telmo Rodríguez»); null si va en el nombre.';

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  (
    'Spanish Wine Lover: notas de cata de vinos españoles',
    'spanish-wine-lover',
    'guia',
    'https://spanishwinelover.com',
    'mensual',
    'robots.txt (2026-12-07): no existe (la URL devuelve la portada), así que no hay restricciones. Aviso legal: '
    'prohíbe la reproducción y el uso no privado de sus contenidos; app privada, solo hechos con enlace; pedir permiso '
    'antes de una fase pública. Se lee /notas-de-cata (una tabla con todas las catas: puntos, vino, añada, tipo y D.O.) '
    'y, solo para las catas nuevas, su ficha (bodega, fecha de cata y catador), a 3–5 s. Nunca la nota de cata, el '
    'precio ni las fotos.'
  )
on conflict (slug) do nothing;
