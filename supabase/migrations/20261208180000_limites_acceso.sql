-- Límite de intentos en login, registro y recuperar contraseña.
-- Supabase Auth ya limita por IP, pero ve la IP del servidor de Vercel (las llamadas
-- salen de las Server Actions), así que ese límite es común a todos: quien machaque el
-- login bloquearía a todo el mundo. Este límite va delante, por IP real del visitante
-- y por email, y corta antes de llegar a Supabase.
-- Solo se guardan huellas (sha-256) calculadas en el servidor, nunca la IP ni el email,
-- y las filas se borran al día siguiente.

create table public.limites_acceso (
  clave text not null,
  ventana timestamptz not null,
  intentos integer not null default 1,
  primary key (clave, ventana)
);

alter table public.limites_acceso enable row level security;
-- Sin políticas: solo se toca a través de la función.

-- Suma un intento a la clave en la ventana actual (fija, de p_segundos) y dice si
-- sigue dentro del límite. Callable sin sesión: es lo que hace el login.
create or replace function public.consumir_limite(p_clave text, p_maximo integer, p_segundos integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  _ventana timestamptz;
  _n integer;
begin
  if coalesce(p_clave, '') = '' or length(p_clave) > 120 or p_maximo < 1 or p_segundos not between 60 and 86400 then
    return true;
  end if;
  _ventana := to_timestamp(floor(extract(epoch from now()) / p_segundos) * p_segundos);
  insert into public.limites_acceso (clave, ventana)
  values (p_clave, _ventana)
  on conflict (clave, ventana) do update set intentos = public.limites_acceso.intentos + 1
  returning intentos into _n;
  -- Limpieza de vez en cuando: nada de esto sirve pasado un día.
  if random() < 0.02 then
    delete from public.limites_acceso where ventana < now() - interval '1 day';
  end if;
  return _n <= p_maximo;
end;
$$;

revoke execute on function public.consumir_limite(text, integer, integer) from public;
grant execute on function public.consumir_limite(text, integer, integer) to anon, authenticated, service_role;
