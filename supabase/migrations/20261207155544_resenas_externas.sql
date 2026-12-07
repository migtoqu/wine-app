-- Reseñas externas (SCOPE §5.4 y §6.3, ROADMAP Fase 2): críticas publicadas en otras webs sobre un
-- vino, con medio, autor, puntuación, fecha y enlace al artículo. Ver scrapers/lib/resenas.ts.
--
-- Idea general:
--   * Una reseña cuelga de un vino (vino_id) y lleva la añada catada (anio, null = sin añada).
--     Mientras no se reconoce el vino queda sin vino_id ('pendiente') y el scraper la reintenta en
--     cada ejecución: no crea bodegas ni vinos.
--   * La clave es (fuente, id_externo): volver a ejecutar el scraper no duplica.
--   * Solo hechos (docs/SOURCES.md, «Política de textos»): medio, autor, título del artículo,
--     puntuación, fecha y enlace. Nunca la nota de cata. `extracto` queda para fuentes que permitan
--     citar (licencia abierta o permiso), y aun así breve.
--   * Lectura pública de las reseñas con vino; escriben los scrapers (service_role) y el admin,
--     que puede ocultar (`oculto_admin`, que ningún scraper toca) o borrar.

create table public.resenas_externas (
  id               uuid primary key default gen_random_uuid(),
  fuente_id        uuid not null references public.fuentes (id) on delete cascade,
  id_externo       text not null,
  -- Borrar el vino no borra la reseña: vuelve a quedar pendiente y se reintenta.
  vino_id          uuid references public.vinos (id) on delete set null,
  -- Medio y autor tal como se citan en la ficha («Wine Anorak», «Jamie Goode»).
  medio            text not null,
  autor            text,
  -- Título del artículo donde aparece la reseña.
  titulo           text,
  -- El vino tal como lo nombra el medio («Torres Mas La Plana 2020 Penedès, Spain»).
  nombre_leido     text not null,
  anio             smallint,
  puntos           numeric(5, 1),
  escala_max       smallint,
  extracto         text,
  url              text not null,
  fecha            date,
  -- Por qué está (o no) emparejada: «vino_nombre», «bodega fuera del catálogo»…
  motivo           text,
  confianza        numeric(4, 3),
  visto_por_ultima_vez timestamptz not null default now(),
  -- Decisión del admin: la reseña no se muestra. Ningún scraper lo cambia.
  oculto_admin     boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint resenas_externas_fuente_id_id_externo_key unique (fuente_id, id_externo),
  constraint resenas_externas_anio_check check (anio between 1800 and 2100),
  constraint resenas_externas_puntos_check check (puntos > 0 and puntos <= escala_max),
  constraint resenas_externas_escala_check check (escala_max between 5 and 1000),
  constraint resenas_externas_extracto_check check (char_length(extracto) <= 300),
  constraint resenas_externas_url_check check (url ~* '^https?://')
);

create index resenas_externas_vino_id_idx on public.resenas_externas (vino_id) where vino_id is not null;

create trigger set_updated_at before update on public.resenas_externas
  for each row execute function public.set_updated_at();

-- Fusión de vinos: admin_fusionar deja la supresión 'fusion' antes de borrar el origen; las
-- reseñas pasan al superviviente en vez de quedarse sin vino.
create or replace function public.vinos_mover_resenas()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  destino uuid;
begin
  select s.fusionada_en into destino
  from public.supresiones s
  where s.entidad_tipo = 'vino' and s.entidad_id = old.id and s.motivo = 'fusion';
  if destino is not null then
    update public.resenas_externas set vino_id = destino where vino_id = old.id;
  end if;
  return old;
end
$$;

revoke execute on function public.vinos_mover_resenas() from public, anon, authenticated;

create trigger mover_resenas before delete on public.vinos
  for each row execute function public.vinos_mover_resenas();

-- =====================================================================
-- Permisos y RLS
-- =====================================================================

alter table public.resenas_externas enable row level security;

revoke all on public.resenas_externas from anon, authenticated;
grant select, insert, update, delete on public.resenas_externas to service_role;
grant select on public.resenas_externas to anon, authenticated;
grant update, delete on public.resenas_externas to authenticated;

-- Las pendientes (sin vino) y las ocultas por el admin solo las ve el admin.
create policy "lectura publica" on public.resenas_externas for select to anon, authenticated
  using (vino_id is not null and not oculto_admin);
create policy "admin lee" on public.resenas_externas for select to authenticated
  using ((select public.is_admin()));
create policy "admin actualiza" on public.resenas_externas for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin borra" on public.resenas_externas for delete to authenticated
  using ((select public.is_admin()));

-- =====================================================================
-- Fuente: Wine Anorak (Jamie Goode)
-- =====================================================================
-- Auditoría (2026-12-07) en docs/SOURCES.md §9.4.

insert into public.fuentes (nombre, slug, tipo, url_base, frecuencia, notas_robots) values
  (
    'Wine Anorak (Jamie Goode): reseñas de vinos españoles',
    'wine-anorak',
    'guia',
    'https://wineanorak.com',
    'mensual',
    'robots.txt (2026-12-07): User-agent * solo prohíbe /wp-admin/. Sin Content Signals ni prohibición de robots en la web '
    '(pie: «Copyright © wineanorak.com. All rights reserved.»). Se lee la API pública de WordPress '
    '(/wp-json/wp/v2/posts?categories=49, la categoría Spain): unas 2 peticiones de 100 artículos, a 6 s. De cada vino '
    'reseñado se guardan solo hechos: nombre del vino tal cual, añada, puntos sobre 100, autor, título y fecha del '
    'artículo y su enlace. Nunca la nota de cata ni las fotos.'
  )
on conflict (slug) do nothing;
