-- Ofertas que llevan semanas sin verse seguían «disponibles» y salían como mejor precio
-- (2026-12-08: 93, p. ej. Matarromera Crianza 2019 a 139,90 € en Vinoselección, vista por
-- última vez el 11 de noviembre). marcar_ofertas_no_vistas solo actúa al cerrar una
-- ejecución completa; si una tienda deja de cargar entera (volumen anómalo, web caída),
-- nunca llega. Red de seguridad diaria: lo no visto en 21 días (tres ejecuciones semanales)
-- pasa a no disponible. No se borra nada; si la tienda la vuelve a listar, el scraper la
-- marca disponible otra vez.
--
-- Además, 8 ofertas de botellas grandes rotuladas como 75 cl por la tienda pero con el
-- formato en la URL (mágnum, jeroboam); el scraper ya las lee bien en adelante.

create function public.caducar_ofertas_no_vistas(p_dias integer default 21)
returns integer
language sql
security definer
set search_path = ''
as $$
  with c as (
    update public.ofertas
       set disponible = false
     where disponible
       and visto_por_ultima_vez < now() - make_interval(days => greatest(p_dias, 7))
    returning 1
  )
  select count(*)::integer from c;
$$;

revoke execute on function public.caducar_ofertas_no_vistas(integer) from public, anon, authenticated;
grant execute on function public.caducar_ofertas_no_vistas(integer) to service_role;

select cron.schedule('caducar-ofertas-no-vistas', '30 4 * * *', $$select public.caducar_ofertas_no_vistas()$$);

select public.caducar_ofertas_no_vistas();

update public.ofertas
   set formato_ml = case
         when lower(url) ~ 'doble[-_ ]?m[aá]gnum|jeroboam' then 3000
         else 1500
       end
 where formato_ml <= 750
   and lower(url) ~ '^https?://[^/]+/.*(m[aá]gnum|jeroboam)';

refresh materialized view concurrently public.mapa_bodegas_mv;
