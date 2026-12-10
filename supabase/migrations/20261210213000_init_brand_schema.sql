-- BrandForge: brands, generation jobs and the images each job produces.
-- Every row belongs to auth.uid(); RLS keeps users isolated.

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  pitch text check (char_length(pitch) <= 500),
  style text check (char_length(style) <= 300),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create type public.generation_mode as enum ('grid', 'variation', 'upscale');
create type public.generation_status as enum ('pending', 'done', 'failed');
create type public.asset_kind as enum ('logo', 'icon', 'pattern', 'mockup', 'social');

create table public.generations (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  prompt text not null check (char_length(prompt) between 1 and 1000),
  asset_kind public.asset_kind not null default 'logo',
  mode public.generation_mode not null default 'grid',
  parent_image_id uuid,
  model text not null,
  status public.generation_status not null default 'pending',
  error text,
  created_at timestamptz not null default now()
);

create table public.images (
  id uuid primary key default gen_random_uuid(),
  generation_id uuid not null references public.generations (id) on delete cascade,
  brand_id uuid not null references public.brands (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position smallint not null check (position between 0 and 3),
  storage_path text not null,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  unique (generation_id, position)
);

alter table public.generations
  add constraint generations_parent_image_fk
  foreign key (parent_image_id) references public.images (id) on delete set null;

create index on public.brands (user_id, created_at desc);
create index on public.generations (brand_id, created_at desc);
create index on public.images (generation_id);
create index on public.images (brand_id) where is_favorite;

alter table public.brands enable row level security;
alter table public.generations enable row level security;
alter table public.images enable row level security;

-- brands: owner has full access; anyone can read public brands (showcase)
create policy "brands: owner all" on public.brands
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "brands: public read" on public.brands
  for select to anon, authenticated
  using (is_public);

-- generations: owner only, and only inside brands they own
create policy "generations: owner select" on public.generations
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "generations: owner insert" on public.generations
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.brands b where b.id = brand_id and b.user_id = (select auth.uid()))
  );

create policy "generations: owner update" on public.generations
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- images: owner full access; public brands expose their favorites
create policy "images: owner all" on public.images
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "images: public favorites read" on public.images
  for select to anon, authenticated
  using (
    is_favorite and exists (select 1 from public.brands b where b.id = brand_id and b.is_public)
  );

-- Realtime: stream jobs and images into the grid as they land
alter publication supabase_realtime add table public.generations, public.images;

-- Storage: private bucket, one folder per user: {user_id}/{brand_id}/{generation_id}/{n}.png
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-assets', 'brand-assets', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);

create policy "brand-assets: owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'brand-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "brand-assets: owner write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'brand-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "brand-assets: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'brand-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "brand-assets: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'brand-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
