-- Álbum de la familia: orden de las fotos elegido a mano (arrastrándolas)
-- Cada foto guarda su puesto en su carpeta (fotos.orden) y en cada uno de «Mis álbumes»
-- (mis_albumes_fotos.orden). Si está vacío, la foto va por fecha, como hasta ahora.
-- Las fotos nuevas de un álbum ya ordenado a mano se ponen al final.

alter table public.fotos             add column if not exists orden int;
alter table public.mis_albumes_fotos add column if not exists orden int;

drop index if exists public.fotos_album_orden_idx;
create index if not exists fotos_album_orden_idx on public.fotos (album_id, orden, tomada_en, nombre_archivo);

-- Guardar el orden de una carpeta de una vez: la lista de ids en el orden nuevo.
-- Lista vacía = volver al orden por fecha.
create or replace function public.ordenar_carpeta(p_album uuid, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not (select public.es_familia()) then raise exception 'Sin permiso'; end if;
  update public.fotos set orden = null where album_id = p_album and orden is not null;
  update public.fotos f set orden = t.pos
  from unnest(coalesce(p_ids, '{}')) with ordinality as t(id, pos)
  where f.id = t.id and f.album_id = p_album;
end;
$$;

create or replace function public.ordenar_mi_album(p_album uuid, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not (select public.es_familia()) then raise exception 'Sin permiso'; end if;
  update public.mis_albumes_fotos set orden = null where mi_album_id = p_album and orden is not null;
  update public.mis_albumes_fotos x set orden = t.pos
  from unnest(coalesce(p_ids, '{}')) with ordinality as t(id, pos)
  where x.foto_id = t.id and x.mi_album_id = p_album;
end;
$$;

revoke all on function public.ordenar_carpeta(uuid, uuid[])  from public, anon;
revoke all on function public.ordenar_mi_album(uuid, uuid[]) from public, anon;
grant execute on function public.ordenar_carpeta(uuid, uuid[])  to authenticated;
grant execute on function public.ordenar_mi_album(uuid, uuid[]) to authenticated;

-- La portada por defecto (si no se eligió una) pasa a ser la primera foto del orden
create or replace view public.albums_resumen with (security_invoker = true) as
select
  a.id, a.nombre, a.descripcion, a.portada_id, a.created_at,
  count(f.id)::int      as num_fotos,
  min(f.tomada_en)      as desde,
  max(f.tomada_en)      as hasta,
  coalesce(p.ruta_mini, (
    select f2.ruta_mini from public.fotos f2
    where f2.album_id = a.id
    order by f2.orden nulls last, f2.tomada_en nulls last, f2.nombre_archivo
    limit 1
  )) as portada_mini
from public.albums a
left join public.fotos f on f.album_id = a.id
left join public.fotos p on p.id = a.portada_id
group by a.id, p.ruta_mini;

create or replace view public.mis_albumes_resumen with (security_invoker = true) as
select
  m.id, m.nombre, m.portada_id, m.created_at,
  count(f.id)::int  as num_fotos,
  min(f.tomada_en)  as desde,
  max(f.tomada_en)  as hasta,
  coalesce(p.ruta_mini, (
    select f2.ruta_mini from public.mis_albumes_fotos x2 join public.fotos f2 on f2.id = x2.foto_id
    where x2.mi_album_id = m.id
    order by x2.orden nulls last, f2.tomada_en nulls last, f2.nombre_archivo
    limit 1
  )) as portada_mini
from public.mis_albumes m
left join public.mis_albumes_fotos x on x.mi_album_id = m.id
left join public.fotos f on f.id = x.foto_id
left join public.fotos p on p.id = m.portada_id
group by m.id, p.ruta_mini;

-- Las fotos de cada álbum, ahora con su puesto en ese álbum
create or replace view public.fotos_de_mis_albumes with (security_invoker = true) as
select x.mi_album_id, f.id, f.album_id, f.nombre_archivo, f.ruta_original, f.ruta_media, f.ruta_mini,
       f.ancho, f.alto, f.tomada_en, f.caras_analizadas, x.orden
from public.mis_albumes_fotos x
join public.fotos f on f.id = x.foto_id;

revoke all on public.albums_resumen, public.mis_albumes_resumen, public.fotos_de_mis_albumes from anon, public;
grant select on public.albums_resumen, public.mis_albumes_resumen, public.fotos_de_mis_albumes to authenticated;

notify pgrst, 'reload schema';
