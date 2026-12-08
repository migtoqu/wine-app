-- C.R.D.O. Ribeira Sacra (2026-12-08): el consejo publica el listado completo de bodegas en CSV
-- (scrapers/fuentes/consejos/ribeira-sacra.ts). Idempotente. La D.O. ya está en las semillas.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  ('Consejo Regulador D.O. Ribeira Sacra', 'cr-ribeira-sacra', 'consejo_regulador', 'http://ribeirasacra.org', 'semanal',
   'robots.txt (2026-12-08): `Allow: /`. Se lee el CSV que el propio consejo ofrece en «Listado de bodegas» '
   '(/bodegas_csv.php?idioma=es, 87 bodegas): dirección, coordenadas, teléfono, email, web, marcas y variedades. Una sola '
   'petición, sin fichas. Aviso legal: prohíbe la reproducción con fines comerciales sin autorización; app privada y '
   'sin ánimo de lucro, solo hechos con enlace; pedir permiso antes de una fase pública.')
on conflict (slug) do nothing;
