-- D.O. Rías Baixas (2026-12-09): el consejo regulador (doriasbaixas.com) responde 403 a los bots y no se
-- elude. La Ruta do Viño Rías Baixas publica sus socios (bodegas visitables de la D.O.) en la API de
-- WordPress, con ficha por socio (scrapers/fuentes/consejos/rias-baixas.ts). Idempotente; la D.O. ya
-- está en las semillas. Rías Baixas era la D.O. grande sin directorio: 21 de sus 29 bodegas no tenían
-- ni D.O. ni web, así que sus vinos no aparecían y los premios no se emparejaban.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  ('Ruta do Viño Rías Baixas', 'ruta-vino-rias-baixas', 'guia', 'https://rutadelvinoriasbaixas.com', 'semanal',
   'robots.txt (2026-12-09): solo bloquea wp-admin, wc-logs y add-to-cart; la API de WordPress está permitida. '
   'Se leen /wp-json/wp/v2/members (socios, ~46 bodegas) y /wp-json/wp/v2/municipality, y cada ficha /socios/<slug>/: '
   'solo hechos (dirección, teléfono, web, email). El consejo (doriasbaixas.com) da 403 a los bots: no se usa. '
   'Aviso legal: la reproducción requiere autorización escrita; app privada y sin ánimo de lucro, solo hechos con '
   'enlace; pedir permiso antes de una fase pública.')
on conflict (slug) do nothing;
