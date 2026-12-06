-- Wine Spectator Top 100: certamen y fuente. Ver scrapers/fuentes/wine-spectator/.
-- La lista anual de los 100 vinos del año de la revista (desde 1988), de todo el mundo: puntuación
-- sobre 100 y puesto. Se lee de los ficheros JavaScript públicos de la aplicación de la lista.
-- Es una guía (puntos), con su propio certamen para no mezclarla con los puntos de Wine Spectator
-- citados por tiendas (certamen «wine-spectator»).

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  (
    'Wine Spectator Top 100 (lista anual)',
    'wine-spectator-top100',
    'guia',
    'https://top100-list.winespectator.com',
    'mensual',
    'robots.txt (2026-12-06): top100.winespectator.com solo prohíbe /wp-admin/ y redirige a top100-list.winespectator.com, '
    'cuyo robots.txt no prohíbe nada («Disallow:» vacío). Las listas van dentro de los ficheros JavaScript de la aplicación '
    '(/static/js/main.<hash>.js y un trozo por año), los mismos que descarga cualquier visitante, sin sesión. Se leen solo '
    'los hechos: bodega, vino, añada, país, región, puntuación y puesto; nunca la nota de cata ni la imagen de la etiqueta. '
    'Unas 40 peticiones la carga histórica, a 5 s.'
  )
on conflict (slug) do nothing;

insert into public.certamenes (nombre, slug, tipo, escala_max, web, pais, fuente_id, orden)
select 'Wine Spectator Top 100', 'wine-spectator-top-100', 'guia', 100,
       'https://top100.winespectator.com', 'US', f.id, 29
from public.fuentes f where f.slug = 'wine-spectator-top100'
on conflict (slug) do nothing;
