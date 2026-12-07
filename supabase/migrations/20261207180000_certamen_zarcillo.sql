-- Premios Zarcillo (Zarcillo International Wine Awards): certamen y fuente. Ver scrapers/fuentes/zarcillo/.
-- Concurso bienal de Castilla y León. Los ganadores de cada edición están en PDF (Gran Zarcillo de Oro,
-- Zarcillo de Oro y Zarcillo de Plata); desde 2018 son tablas con marca, añada, bodega, grupo y D.O.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  (
    'Premios Zarcillo (ganadores)',
    'premios-zarcillo',
    'guia',
    'https://www.premioszarcillo.com',
    'mensual',
    'robots.txt (2026-12-07): solo prohíbe /wp-admin/. Se leen las dos páginas públicas de ganadores '
    '(/gran-zarcillo-de-oro/ y /zarcillo-oro-plata/) y los PDF que enlazan, uno por edición y medalla: '
    'marca, añada, bodega, grupo (categoría) y D.O. Las ediciones de 2013 y 2015 son escaneos o fichas sin '
    'tabla y no se leen. Solo hechos, con enlace al PDF. Unas 15 peticiones la carga histórica, a 5 s.'
  )
on conflict (slug) do nothing;

insert into public.certamenes (nombre, slug, tipo, escala_max, web, pais, fuente_id, orden)
select 'Premios Zarcillo', 'premios-zarcillo', 'concurso', null,
       'https://www.premioszarcillo.com', 'ES', f.id, 25
from public.fuentes f where f.slug = 'premios-zarcillo'
on conflict (slug) do nothing;
