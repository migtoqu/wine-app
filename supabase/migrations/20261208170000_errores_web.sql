-- Monitorización de errores de la web, sin servicios de pago.
-- Los errores de servidor (instrumentation.ts) y los que caen en las pantallas de
-- error del navegador se registran aquí, agrupados: el mismo error en la misma ruta
-- suma «veces» en lugar de crear filas nuevas, así la tabla no crece sin control.
-- Sin datos personales: solo la ruta (sin query ni tokens de listas compartidas),
-- el mensaje recortado y el digest de Next.

create table public.errores_web (
  id bigint generated always as identity primary key,
  origen text not null check (origen in ('servidor', 'cliente')),
  ruta text not null default '',
  tipo text,
  mensaje text not null,
  digest text,
  veces integer not null default 1,
  primero timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  huella text generated always as (md5(origen || '|' || ruta || '|' || mensaje)) stored
);

create unique index errores_web_huella on public.errores_web (huella);
create index errores_web_ultimo on public.errores_web (ultimo desc);

alter table public.errores_web enable row level security;

create policy "admin lee errores" on public.errores_web
  for select to authenticated using (public.is_admin());
create policy "admin borra errores" on public.errores_web
  for delete to authenticated using (public.is_admin());

-- Única vía de escritura. Callable sin sesión (un error puede ocurrir antes de
-- entrar), así que limpia y acota todo lo que recibe.
create or replace function public.registrar_error_web(
  p_origen text,
  p_mensaje text,
  p_ruta text default null,
  p_tipo text default null,
  p_digest text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _ruta text;
  _mensaje text;
begin
  if p_origen not in ('servidor', 'cliente') or coalesce(btrim(p_mensaje), '') = '' then
    return;
  end if;
  -- Ruta sin query ni fragmento, y sin el token de las listas compartidas.
  _ruta := left(split_part(split_part(coalesce(p_ruta, ''), '?', 1), '#', 1), 200);
  _ruta := regexp_replace(_ruta, '/lista/[^/]+', '/lista/[token]', 'g');
  _mensaje := left(btrim(p_mensaje), 500);

  -- Freno ante una avalancha: con más de 1.000 errores distintos solo se suman
  -- repeticiones de los que ya existen.
  if (select count(*) from public.errores_web) >= 1000 then
    update public.errores_web
       set veces = veces + 1, ultimo = now()
     where huella = md5(p_origen || '|' || _ruta || '|' || _mensaje);
    return;
  end if;

  insert into public.errores_web (origen, ruta, tipo, mensaje, digest)
  values (p_origen, _ruta, left(p_tipo, 40), _mensaje, left(p_digest, 80))
  on conflict (huella) do update
    set veces = public.errores_web.veces + 1,
        ultimo = now(),
        digest = coalesce(excluded.digest, public.errores_web.digest),
        tipo = coalesce(excluded.tipo, public.errores_web.tipo);
end;
$$;

revoke execute on function public.registrar_error_web(text, text, text, text, text) from public;
grant execute on function public.registrar_error_web(text, text, text, text, text) to anon, authenticated, service_role;
