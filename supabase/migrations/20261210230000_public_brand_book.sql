-- Manual de marca público: si la marca es pública, cualquiera puede leer los archivos de sus favoritos (★).
-- Aditivo: no toca las políticas de dueño.
create policy "brand-assets: public kit read" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'brand-assets'
    and exists (
      select 1
      from public.images i
      join public.brands b on b.id = i.brand_id
      where i.storage_path = storage.objects.name and i.is_favorite and b.is_public
    )
  );

create index if not exists images_storage_path_idx on public.images (storage_path);
