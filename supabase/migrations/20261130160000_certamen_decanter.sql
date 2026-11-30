-- Decanter World Wine Awards (DWWA): certamen y fuente. Ver scrapers/fuentes/decanter/.
-- Medallas y puntos de los vinos españoles de cada edición (2018–), leídos del mismo JSON público
-- que carga la web de resultados awards.decanter.com. Va antes que el Concours Mondial en la ficha.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  (
    'Decanter World Wine Awards (resultados)',
    'decanter-wwa',
    'guia',
    'https://awards.decanter.com',
    'mensual',
    'robots.txt (2026-11-30): awards.decanter.com con «User-agent: *» sin Disallow; el servicio de resultados '
    '(decanterresultsapi.decanter.com) no publica robots.txt (404). Se pide solo el JSON público de España por edición '
    '(/api/DWWA/<año>/wines/search?country=Spain, el mismo que pide la web, sin sesión): productor, nombre, añada, '
    'región, color y estilo, medalla y puntos. Una petición por edición, a 10 s. No se leen las fichas (notas de cata) '
    'ni los certificados. Solo hechos, con enlace a la ficha pública.'
  )
on conflict (slug) do nothing;

insert into public.certamenes (nombre, slug, tipo, escala_max, web, pais, fuente_id, orden)
select 'Decanter World Wine Awards', 'decanter-wwa', 'concurso', 100,
       'https://awards.decanter.com', 'GB', f.id, 10
from public.fuentes f where f.slug = 'decanter-wwa'
on conflict (slug) do nothing;
