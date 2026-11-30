-- Álbum de la familia: fotolibros compartidos por enlace
-- Un almacén PÚBLICO aparte ("compartidos") con las páginas ya montadas de los fotolibros que
-- la familia decide compartir. Cada libro va en una carpeta con un código secreto imposible de adivinar:
-- solo quien tenga el enlace lo ve. Las fotos originales siguen en el almacén privado "fotos".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('compartidos', 'compartidos', true, 10485760, array['image/jpeg', 'application/json'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'application/json'];

-- Solo la familia puede subir, cambiar, listar o borrar lo compartido (verlo es por enlace directo)
drop policy if exists "La familia lista lo compartido" on storage.objects;
create policy "La familia lista lo compartido" on storage.objects
  for select to authenticated using (bucket_id = 'compartidos' and (select public.es_familia()));
drop policy if exists "La familia comparte" on storage.objects;
create policy "La familia comparte" on storage.objects
  for insert to authenticated with check (bucket_id = 'compartidos' and (select public.es_familia()));
drop policy if exists "La familia cambia lo compartido" on storage.objects;
create policy "La familia cambia lo compartido" on storage.objects
  for update to authenticated using (bucket_id = 'compartidos' and (select public.es_familia()));
drop policy if exists "La familia deja de compartir" on storage.objects;
create policy "La familia deja de compartir" on storage.objects
  for delete to authenticated using (bucket_id = 'compartidos' and (select public.es_familia()));
