-- Dos consejos aplazados el 2026-11-27 porque su directorio se pinta por script; el 2026-12-07 se vio que
-- sus fichas de bodega están en los sitemaps de Yoast (scrapers/fuentes/consejos/montsant.ts y
-- montilla-moriles.ts). Idempotente: `on conflict (slug) do nothing`. Las D.O. ya están en las semillas.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  ('Consejo Regulador D.O. Montsant', 'cr-montsant', 'consejo_regulador', 'https://www.domontsant.com', 'semanal',
   'robots.txt (2026-12-07): Crawl-delay 10 (se respeta) y solo rutas de WordPress (/wp-admin, /page/, ?s=…). Se lee '
   '/celler-sitemap.xml (solo las fichas en catalán, no las copias /es/ y /en/) y cada ficha /celler/<slug>/: dirección, '
   'teléfono, web y el email que lleva en claro el título del enlace. Nunca la descripción ni las imágenes.'),
  ('Consejo Regulador D.O.P. Montilla-Moriles', 'cr-montilla-moriles', 'consejo_regulador', 'https://www.montillamoriles.es', 'semanal',
   'robots.txt (2026-12-07): solo /wp-admin/. Se lee /w2dc_listing-sitemap.xml (sin las copias /en/) y cada ficha '
   '/bodegas/listado/bodegas-listado/<slug>/: dirección, teléfono, email, coordenadas del mapa y si es visitable. Los '
   'productores de vinagre se descartan. Aviso legal: prohíbe la reproducción sin consentimiento escrito; app privada, '
   'solo hechos con enlace; pedir permiso antes de una fase pública.')
on conflict (slug) do nothing;
