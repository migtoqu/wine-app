-- Liquidez de precios: tienda QuieroVinos (scraper en scrapers/fuentes/tiendas/; SOURCES §4.8).
-- Una fila en `fuentes` y otra en `tiendas`. Idempotente: no pisa ediciones del admin.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  (
    'QuieroVinos',
    'quierovinos',
    'tienda',
    'https://www.quierovinos.com',
    'semanal',
    'robots.txt (2026-12-10): PrestaShop por defecto para * (bloquea orden, búsqueda, carrito y cuenta); '
    'permite /es/clasificacion-vinos/do/<d.o.>?page=N y las fichas. Aviso legal (/es/info/aviso-legal) y '
    'condiciones generales leídos el 2026-12-10: sin cláusula contra robots ni extracción ni contra enlazar. '
    'Listados de D.O. y una petición por ficha (JSON-LD y ficha técnica); solo hechos; 10-14 s entre '
    'peticiones, tope de 1000 por ejecución con rotación (primero las fichas nunca vistas o vistas hace más '
    'tiempo). Imágenes solo enlazadas; cada precio enlaza a su ficha.'
  )
on conflict (slug) do nothing;

insert into public.tiendas (nombre, slug, tipo, web, fuente_id)
select f.nombre, f.slug, 'especializada', f.url_base, f.id
from public.fuentes f
where f.slug = 'quierovinos'
on conflict do nothing;
