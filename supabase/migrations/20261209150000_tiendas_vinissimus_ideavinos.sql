-- Liquidez de precios: tiendas Vinissimus e Ideavinos (scraper en scrapers/fuentes/tiendas/; SOURCES §4.7).
-- Una fila en `fuentes` y otra en `tiendas` por tienda. Idempotente: no pisa ediciones del admin.
-- Descartadas en el audit del 2026-12-09 (bloqueo anti-bot, robots.txt o términos): ver SOURCES §4.7.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  (
    'Vinissimus',
    'vinissimus',
    'tienda',
    'https://www.vinissimus.com',
    'semanal',
    'robots.txt (2026-12-09): para * solo bloquea carrito, pago, cuenta, pedidos y newsletter; veta por nombre '
    'a bots de entrenamiento (CCBot, Bytespider, meta-externalagent…), no a nuestro UA. Condiciones generales '
    '(/es/conditions/, v3.0 de 2026-09-22, leídas el 2026-12-09): reservan los contenidos para uso personal y '
    'autorizan expresamente enlazar cualquier página; sin cláusula contra robots ni extracción. Se leen solo los '
    'listados por color (/es/vinos/<tipo>/?cursor=N): nombre, bodega, región, uvas, precio y stock de cada '
    'tarjeta; no se piden fichas ni se leen opiniones, puntos ni textos. 10-14 s entre peticiones, tope de 260 '
    'por ejecución. Imágenes solo enlazadas; cada precio enlaza a su ficha.'
  ),
  (
    'Ideavinos',
    'ideavinos',
    'tienda',
    'https://www.ideavinos.com',
    'semanal',
    'robots.txt (2026-12-09): Allow: / para * con Content-Signal search=yes, ai-train=no, use=reference; veta '
    'por nombre a bots de IA, no a nuestro UA. Aviso legal (/aviso-legal, leído el 2026-12-09): reserva los '
    'contenidos para uso personal y autoriza expresamente enlazar; sin cláusula contra robots ni extracción. '
    'Listados /denominacion/<d.o.>?p=N y fichas (JSON-LD; el tipo, de la primera frase de la descripción, que '
    'no se guarda). Solo hechos; 10-14 s entre peticiones y tope de 1000 por ejecución. Imágenes solo enlazadas.'
  )
on conflict (slug) do nothing;

insert into public.tiendas (nombre, slug, tipo, web, fuente_id)
select f.nombre, f.slug, 'especializada', f.url_base, f.id
from public.fuentes f
where f.slug in ('vinissimus', 'ideavinos')
on conflict do nothing;
