-- Álbum de la familia: esquema inicial
-- Acceso solo para los correos de la tabla "familia". Todo lo demás queda cerrado.

-- 1. Lista de la familia (quién puede entrar)
create table public.familia (
  email      text primary key check (email = lower(email)),
  nombre     text,
  es_admin   boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.es_familia() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.familia f
    where f.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.familia f
    where f.email = lower(coalesce(auth.jwt() ->> 'email', '')) and f.es_admin
  );
$$;

revoke all on function public.es_familia() from public, anon;
revoke all on function public.es_admin()   from public, anon;
grant execute on function public.es_familia() to authenticated;
grant execute on function public.es_admin()   to authenticated;

-- 2. Álbumes y fotos
create table public.albums (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (length(trim(nombre)) between 1 and 200),
  descripcion text,
  portada_id  uuid,
  creado_por  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.fotos (
  id             uuid primary key default gen_random_uuid(),
  album_id       uuid not null references public.albums(id) on delete cascade,
  nombre_archivo text not null,
  ruta_original  text,
  ruta_media     text not null,
  ruta_mini      text not null,
  tipo           text,
  ancho          int,
  alto           int,
  bytes          bigint,
  tomada_en      timestamptz,
  subida_por     uuid default auth.uid() references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (album_id, nombre_archivo)
);

alter table public.albums
  add constraint albums_portada_fk foreign key (portada_id)
  references public.fotos(id) on delete set null;

create index fotos_album_orden_idx on public.fotos (album_id, tomada_en, nombre_archivo);
create index albums_portada_idx on public.albums (portada_id);
create index albums_creado_por_idx on public.albums (creado_por);
create index fotos_subida_por_idx on public.fotos (subida_por);

-- 3. Seguridad por filas (RLS) y permisos explícitos
alter table public.familia enable row level security;
alter table public.albums  enable row level security;
alter table public.fotos   enable row level security;

revoke all on public.familia, public.albums, public.fotos from anon, public;
grant select, insert, update, delete on public.familia, public.albums, public.fotos to authenticated;

create policy "La familia ve la lista de la familia" on public.familia
  for select to authenticated using ((select public.es_familia()));
create policy "Solo el administrador añade a la familia" on public.familia
  for insert to authenticated with check ((select public.es_admin()));
create policy "Solo el administrador cambia la familia" on public.familia
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "Solo el administrador quita de la familia" on public.familia
  for delete to authenticated using ((select public.es_admin()));

create policy "La familia gestiona los álbumes" on public.albums
  for all to authenticated using ((select public.es_familia())) with check ((select public.es_familia()));
create policy "La familia gestiona las fotos" on public.fotos
  for all to authenticated using ((select public.es_familia())) with check ((select public.es_familia()));

-- 4. Resumen de álbumes para la portada de la app
create view public.albums_resumen with (security_invoker = true) as
select
  a.id, a.nombre, a.descripcion, a.portada_id, a.created_at,
  count(f.id)::int      as num_fotos,
  min(f.tomada_en)      as desde,
  max(f.tomada_en)      as hasta,
  coalesce(p.ruta_mini, (
    select f2.ruta_mini from public.fotos f2
    where f2.album_id = a.id
    order by f2.tomada_en nulls last, f2.nombre_archivo
    limit 1
  )) as portada_mini
from public.albums a
left join public.fotos f on f.album_id = a.id
left join public.fotos p on p.id = a.portada_id
group by a.id, p.ruta_mini;

revoke all on public.albums_resumen from anon, public;
grant select on public.albums_resumen to authenticated;

-- 5. Nadie fuera de la lista puede crearse una cuenta
create or replace function public.solo_familia_registro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.familia where email = lower(new.email)) then
    raise exception 'Este correo no está en la lista de la familia';
  end if;
  return new;
end;
$$;
revoke all on function public.solo_familia_registro() from public, anon, authenticated;

create trigger solo_familia_registro
  before insert on auth.users
  for each row execute function public.solo_familia_registro();

-- 6. Almacén privado de fotos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 52428800, array['image/*'])
on conflict (id) do nothing;

create policy "La familia ve las fotos" on storage.objects
  for select to authenticated using (bucket_id = 'fotos' and (select public.es_familia()));
create policy "La familia sube fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'fotos' and (select public.es_familia()));
create policy "La familia cambia fotos" on storage.objects
  for update to authenticated using (bucket_id = 'fotos' and (select public.es_familia()));
create policy "La familia borra fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'fotos' and (select public.es_familia()));

-- 7. Administrador inicial (puede añadir al resto de la familia desde la app)
insert into public.familia (email, nombre, es_admin)
values ('bucalo.oswaldo@gmail.com', 'Oswaldo', true)
on conflict (email) do update set es_admin = true;
