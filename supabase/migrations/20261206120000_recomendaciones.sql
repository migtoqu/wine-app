-- Recomendaciones por reglas en /yo (Fase 3).
--
-- Perfil de gustos del usuario a partir de lo que ya ha dicho que le gusta:
--   · vinos favoritos (peso 3), valoraciones de 4 o 5 (1,5 y 3), vinos en Mi cava (2)
--     y vinos de sus catas valorados con 4 o 5 (1 y 2);
--   · bodegas favoritas (peso 4) y preferencias de Ajustes (D.O. y uvas 3, tipos 2).
-- De ahí salen pesos por D.O., uva, bodega y tipo. Se puntúan los vinos que el
-- usuario aún no conoce (ni favoritos, ni valorados, ni en su cava, ni catados),
-- con como mucho dos por bodega, y cada uno lleva el motivo que más pesa.
-- Un pequeño desempate por día hace que la lista rote sin ser aleatoria.
--
-- security invoker: la RLS de las tablas personales ya limita a las filas del
-- usuario, y además se filtra por auth.uid() explícitamente.

create or replace function public.recomendaciones_vinos(p_limite integer default 12)
returns table (
  id uuid, slug text, nombre text, tipo public.tipo_vino, crianza public.crianza_vino,
  bodega_slug text, bodega_nombre text, denominacion_slug text, denominacion_nombre text,
  anios smallint[], imagen_url text, imagen_alt text, precio_desde numeric,
  motivo text, motivo_nombre text, puntuacion real
)
language sql
stable
set search_path = ''
as $$
  with yo as (select auth.uid() as uid),
  gustados as (
    select g.vino_id, sum(g.w) as w
    from (
      select f.vino_id, 3.0 as w from public.favoritos f, yo
        where f.usuario_id = yo.uid and f.vino_id is not null
      union all
      select v.vino_id, (v.puntuacion - 3) * 1.5 from public.valoraciones v, yo
        where v.usuario_id = yo.uid and v.puntuacion >= 4
      union all
      select distinct c.vino_id, 2.0 from public.cava c, yo
        where c.usuario_id = yo.uid and c.vino_id is not null
      union all
      select cv.vino_id, (cv.valoracion - 3) * 1.0
        from public.cata_vinos cv join public.catas ca on ca.id = cv.cata_id, yo
        where ca.usuario_id = yo.uid and cv.vino_id is not null and cv.valoracion >= 4
    ) g
    group by g.vino_id
  ),
  -- Todo lo que ya conoce, aunque no le gustara: no se le recomienda.
  conocidos as (
    select f.vino_id from public.favoritos f, yo where f.usuario_id = yo.uid and f.vino_id is not null
    union select v.vino_id from public.valoraciones v, yo where v.usuario_id = yo.uid
    union select c.vino_id from public.cava c, yo where c.usuario_id = yo.uid and c.vino_id is not null
    union select cv.vino_id from public.cata_vinos cv join public.catas ca on ca.id = cv.cata_id, yo
      where ca.usuario_id = yo.uid and cv.vino_id is not null
  ),
  -- Lo que no le gustó (1 o 2) resta peso a su D.O. y a su bodega.
  no_gustados as (
    select v.vino_id, (3 - v.puntuacion) * 1.0 as w from public.valoraciones v, yo
      where v.usuario_id = yo.uid and v.puntuacion <= 2
  ),
  prefs as (
    select p.* from public.preferencias_vino p, yo where p.usuario_id = yo.uid
  ),
  perfil_do as (
    select x.denominacion_id, sum(x.w) as w
    from (
      select v.denominacion_id, g.w from gustados g join public.vinos v on v.id = g.vino_id
        where v.denominacion_id is not null
      union all
      select v.denominacion_id, -n.w from no_gustados n join public.vinos v on v.id = n.vino_id
        where v.denominacion_id is not null
      union all
      select unnest(p.denominacion_ids), 3.0 from prefs p
    ) x
    group by x.denominacion_id
    having sum(x.w) > 0
  ),
  perfil_uva as (
    select x.variedad_id, sum(x.w) as w
    from (
      select distinct on (g.vino_id, av.variedad_id) av.variedad_id, g.w
        from gustados g
        join public.anadas a on a.vino_id = g.vino_id
        join public.anada_variedades av on av.anada_id = a.id
      union all
      select unnest(p.variedad_uva_ids), 3.0 from prefs p
    ) x
    group by x.variedad_id
  ),
  perfil_bodega as (
    select x.bodega_id, sum(x.w) as w
    from (
      select f.bodega_id, 4.0 as w from public.favoritos f, yo
        where f.usuario_id = yo.uid and f.bodega_id is not null
      union all
      select v.bodega_id, g.w from gustados g join public.vinos v on v.id = g.vino_id
      union all
      select v.bodega_id, -n.w from no_gustados n join public.vinos v on v.id = n.vino_id
    ) x
    group by x.bodega_id
    having sum(x.w) > 0
  ),
  perfil_tipo as (
    select x.tipo, sum(x.w) as w
    from (
      select v.tipo, g.w from gustados g join public.vinos v on v.id = g.vino_id
      union all
      select unnest(p.tipos), 2.0 from prefs p
    ) x
    group by x.tipo
  ),
  -- Cada coincidencia de un candidato con el perfil, con su peso.
  coincidencias as (
    select v.id as vino_id, 'bodega'::text as motivo, pb.bodega_id as ref, pb.w
      from perfil_bodega pb join public.vinos v on v.bodega_id = pb.bodega_id
    union all
    select v.id, 'denominacion', pd.denominacion_id, pd.w * 0.8
      from perfil_do pd join public.vinos v on v.denominacion_id = pd.denominacion_id
    union all
    select distinct on (a.vino_id, pu.variedad_id) a.vino_id, 'variedad', pu.variedad_id, pu.w * 0.6
      from perfil_uva pu
      join public.anada_variedades av on av.variedad_id = pu.variedad_id
      join public.anadas a on a.id = av.anada_id
  ),
  candidatos as (
    select c.vino_id, sum(c.w) as base
    from coincidencias c
    where not exists (select 1 from conocidos k where k.vino_id = c.vino_id)
    group by c.vino_id
  ),
  motivos as (
    select distinct on (c.vino_id) c.vino_id, c.motivo, c.ref
    from coincidencias c
    order by c.vino_id, c.w desc, c.motivo
  ),
  puntuados as (
    select v.id, v.bodega_id,
           (k.base
             -- Si el usuario tiene tipos preferidos, los demás tipos pesan menos.
             * case when not exists (select 1 from perfil_tipo) then 1.0
                    when exists (select 1 from perfil_tipo t where t.tipo = v.tipo) then 1.0
                    else 0.35 end
             + coalesce((select least(t.w, 6) * 0.25 from perfil_tipo t where t.tipo = v.tipo), 0)
             + case when exists (select 1 from public.premios pr
                                 where pr.vino_id = v.id and not pr.oculto_admin) then 0.75 else 0 end
             + (abs(pg_catalog.hashtext(v.id::text || current_date::text)) % 1000) / 2000.0
           )::real as puntuacion
    from candidatos k
    join public.vinos v on v.id = k.vino_id
  ),
  elegidos as (
    select p.*
    from (
      select p.*, row_number() over (partition by p.bodega_id order by p.puntuacion desc, p.id) as n
      from puntuados p
    ) p
    where p.n <= 2
    order by p.puntuacion desc, p.id
    limit least(greatest(coalesce(p_limite, 12), 1), 48)
  )
  select
    v.id, v.slug, v.nombre, v.tipo, v.crianza,
    b.slug, b.nombre, d.slug, d.nombre,
    (select array_agg(a.anio order by a.anio desc nulls last) from public.anadas a where a.vino_id = v.id),
    img.url, img.alt,
    public.precio_desde_vino(v.id),
    m.motivo,
    case m.motivo
      when 'bodega' then (select x.nombre from public.bodegas x where x.id = m.ref)
      when 'denominacion' then (select x.nombre from public.denominaciones x where x.id = m.ref)
      when 'variedad' then (select x.nombre from public.variedades_uva x where x.id = m.ref)
    end,
    e.puntuacion
  from elegidos e
  join public.vinos v on v.id = e.id
  join public.bodegas b on b.id = v.bodega_id
  left join public.denominaciones d on d.id = v.denominacion_id
  join motivos m on m.vino_id = v.id
  left join lateral (
    select i.url, i.alt
    from (
      select i.url, i.alt, 0 as grupo, null::smallint as anio, i.tipo, i.principal, i.orden
      from public.imagenes i
      where i.vino_id = v.id and i.estado_enlace <> 'oculto'
      union all
      select i.url, i.alt, 1, a.anio, i.tipo, i.principal, i.orden
      from public.anadas a
      join public.imagenes i on i.anada_id = a.id
      where a.vino_id = v.id and i.estado_enlace <> 'oculto'
    ) i
    order by i.grupo, (i.tipo = 'botella') desc, i.anio desc nulls last, i.principal desc, i.orden
    limit 1
  ) img on true
  order by e.puntuacion desc, v.id;
$$;

revoke all on function public.recomendaciones_vinos(integer) from public, anon;
grant execute on function public.recomendaciones_vinos(integer) to authenticated;
