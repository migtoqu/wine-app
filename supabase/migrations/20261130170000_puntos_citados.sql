-- Puntos de guías citados por tiendas (scrapers/lib/puntos-citados.ts).
-- Peñín, Parker, Suckling, Atkin, Vinous… no se pueden leer en su origen (de pago, con cuenta o
-- con muro antibots; docs/SOURCES.md §9.2). Algunas tiendas (Vinatis) publican esos puntos en la
-- ficha: se guardan como premio de la guía con la mención «Según <tienda>», el enlace a la ficha de
-- la tienda y la fuente de la tienda en `premios.fuente_id`. La tienda no dice la edición de la guía,
-- así que `edicion` pasa a admitir null (solo en estos premios: los certámenes siempre la dan).

alter table public.premios alter column edicion drop not null;

comment on column public.premios.edicion is
  'Año de la edición del certamen; null en puntos citados por una tienda, que no la dice.';

-- Guías: sin fuente propia (las alimentan las tiendas). `orden` tras los concursos leídos en origen.
insert into public.certamenes (nombre, slug, tipo, escala_max, web, pais, orden) values
  ('Guía Peñín',            'guia-penin',      'guia', 100, 'https://www.guiapenin.wine',      'ES', 30),
  ('Robert Parker Wine Advocate', 'robert-parker', 'guia', 100, 'https://www.robertparker.com', 'US', 31),
  ('James Suckling',        'james-suckling',  'guia', 100, 'https://www.jamessuckling.com',   'US', 32),
  ('Tim Atkin',             'tim-atkin',       'guia', 100, 'https://timatkin.com',            'GB', 33),
  ('Vinous',                'vinous',          'guia', 100, 'https://vinous.com',              'US', 34),
  ('Wine Spectator',        'wine-spectator',  'guia', 100, 'https://www.winespectator.com',   'US', 35),
  ('Decanter',              'decanter',        'guia', 100, 'https://www.decanter.com',        'GB', 36),
  ('Jancis Robinson',       'jancis-robinson', 'guia',  20, 'https://www.jancisrobinson.com',  'GB', 37),
  ('Jeb Dunnuck',           'jeb-dunnuck',     'guia', 100, 'https://jebdunnuck.com',          'US', 38),
  ('Falstaff',              'falstaff',        'guia', 100, 'https://www.falstaff.com',        'AT', 39),
  ('Wine Enthusiast',       'wine-enthusiast', 'guia', 100, 'https://www.wineenthusiast.com',  'US', 40),
  ('Guía Proensa',          'guia-proensa',    'guia', 100, 'https://www.guiaproensa.com',     'ES', 41)
on conflict (slug) do nothing;
