-- Álbum de la familia: calendarios de Adviento compartidos por enlace
-- Un almacén PRIVADO aparte ("adviento"). Cada calendario va en una carpeta con un código secreto:
--   <código>/calendario.json   portada (para quién, de parte de quién, año): se ve siempre
--   <código>/AAAA-12-DD.jpg    la foto de cada día   } solo se pueden abrir desde ese día
--   <código>/AAAA-12-DD.json   la frase y el recuerdo } (hora de España), lo diga lo que diga el móvil
--   <código>/borrador.json     el calendario para editarlo: solo la familia
-- Quien tenga el enlace no necesita cuenta. La familia puede verlo todo y editarlo.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('adviento', 'adviento', false, 10485760, array['image/jpeg', 'application/json'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'application/json'];

-- ¿Se puede abrir ya este archivo? El servidor mira la fecha de hoy en España.
create or replace function public.adviento_abierto(p_nombre text) returns boolean
language sql stable set search_path = '' as $$
  select case
    when split_part(p_nombre, '/', 3) <> '' then false
    when split_part(p_nombre, '/', 2) = 'calendario.json' then true
    when split_part(p_nombre, '/', 2) ~ '^20[0-9]{2}-12-(0[1-9]|1[0-9]|2[0-4])\.(jpg|json)$'
      then left(split_part(p_nombre, '/', 2), 10)::date <= (now() at time zone 'Europe/Madrid')::date
    else false
  end;
$$;
grant execute on function public.adviento_abierto(text) to anon, authenticated;

-- Cualquiera con el enlace: la portada siempre, cada casilla solo desde su día
drop policy if exists "Adviento: cada casilla en su día" on storage.objects;
create policy "Adviento: cada casilla en su día" on storage.objects
  for select to anon, authenticated using (bucket_id = 'adviento' and public.adviento_abierto(name));

-- La familia lo ve todo (para preparar el calendario) y es la única que sube, cambia o borra
drop policy if exists "La familia ve los calendarios" on storage.objects;
create policy "La familia ve los calendarios" on storage.objects
  for select to authenticated using (bucket_id = 'adviento' and (select public.es_familia()));
drop policy if exists "La familia crea calendarios" on storage.objects;
create policy "La familia crea calendarios" on storage.objects
  for insert to authenticated with check (bucket_id = 'adviento' and (select public.es_familia()));
drop policy if exists "La familia cambia calendarios" on storage.objects;
create policy "La familia cambia calendarios" on storage.objects
  for update to authenticated using (bucket_id = 'adviento' and (select public.es_familia()));
drop policy if exists "La familia borra calendarios" on storage.objects;
create policy "La familia borra calendarios" on storage.objects
  for delete to authenticated using (bucket_id = 'adviento' and (select public.es_familia()));
