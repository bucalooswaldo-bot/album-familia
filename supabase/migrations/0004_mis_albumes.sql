-- Álbum de la familia: «Mis álbumes»
-- Las carpetas (tabla albums) son lo que se bajó del Mac: cada foto está en una sola carpeta.
-- «Mis álbumes» reúnen fotos de cualquier carpeta sin moverlas ni copiarlas: una foto puede
-- estar en varios. Si se borra una foto, desaparece también de los álbumes donde estaba.

create table if not exists public.mis_albumes (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (length(trim(nombre)) between 1 and 200),
  portada_id  uuid references public.fotos(id) on delete set null,
  creado_por  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.mis_albumes_fotos (
  mi_album_id uuid not null references public.mis_albumes(id) on delete cascade,
  foto_id     uuid not null references public.fotos(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (mi_album_id, foto_id)
);

create index if not exists mis_albumes_fotos_foto_idx on public.mis_albumes_fotos (foto_id);
create index if not exists mis_albumes_portada_idx on public.mis_albumes (portada_id);
create index if not exists mis_albumes_creado_por_idx on public.mis_albumes (creado_por);

alter table public.mis_albumes       enable row level security;
alter table public.mis_albumes_fotos enable row level security;
revoke all on public.mis_albumes, public.mis_albumes_fotos from anon, public;
grant select, insert, update, delete on public.mis_albumes, public.mis_albumes_fotos to authenticated;

drop policy if exists "La familia gestiona sus álbumes" on public.mis_albumes;
create policy "La familia gestiona sus álbumes" on public.mis_albumes
  for all to authenticated using ((select public.es_familia())) with check ((select public.es_familia()));
drop policy if exists "La familia llena sus álbumes" on public.mis_albumes_fotos;
create policy "La familia llena sus álbumes" on public.mis_albumes_fotos
  for all to authenticated using ((select public.es_familia())) with check ((select public.es_familia()));

-- Resumen para la portada de la app (como albums_resumen)
create or replace view public.mis_albumes_resumen with (security_invoker = true) as
select
  m.id, m.nombre, m.portada_id, m.created_at,
  count(f.id)::int  as num_fotos,
  min(f.tomada_en)  as desde,
  max(f.tomada_en)  as hasta,
  coalesce(p.ruta_mini, (
    select f2.ruta_mini from public.mis_albumes_fotos x2 join public.fotos f2 on f2.id = x2.foto_id
    where x2.mi_album_id = m.id
    order by f2.tomada_en nulls last, f2.nombre_archivo
    limit 1
  )) as portada_mini
from public.mis_albumes m
left join public.mis_albumes_fotos x on x.mi_album_id = m.id
left join public.fotos f on f.id = x.foto_id
left join public.fotos p on p.id = m.portada_id
group by m.id, p.ruta_mini;

-- Las fotos de cada álbum, con todos sus datos
create or replace view public.fotos_de_mis_albumes with (security_invoker = true) as
select x.mi_album_id, f.id, f.album_id, f.nombre_archivo, f.ruta_original, f.ruta_media, f.ruta_mini,
       f.ancho, f.alto, f.tomada_en, f.caras_analizadas
from public.mis_albumes_fotos x
join public.fotos f on f.id = x.foto_id;

revoke all on public.mis_albumes_resumen, public.fotos_de_mis_albumes from anon, public;
grant select on public.mis_albumes_resumen, public.fotos_de_mis_albumes to authenticated;
