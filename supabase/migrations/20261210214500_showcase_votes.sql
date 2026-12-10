-- Public showcase: owners publish a brand, anyone signed in (anonymous included) votes once.
create table public.votes (
  brand_id uuid not null references public.brands (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (brand_id, user_id)
);
create index on public.votes (brand_id);

alter table public.votes enable row level security;

create policy "votes: read on public brands" on public.votes
  for select to anon, authenticated
  using (exists (select 1 from public.brands b where b.id = brand_id and b.is_public));

create policy "votes: vote once on public brands" on public.votes
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.brands b where b.id = brand_id and b.is_public)
  );

create policy "votes: retract own" on public.votes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Leaderboard view runs with the caller's permissions, so RLS still applies
create view public.showcase with (security_invoker = true) as
  select b.id, b.name, b.pitch, b.style, b.created_at,
         (select count(*) from public.votes v where v.brand_id = b.id)::int as votes
  from public.brands b
  where b.is_public;

grant select on public.showcase to anon, authenticated;

alter publication supabase_realtime add table public.votes;
alter table public.votes replica identity full;

-- Public brands expose their favorite assets in storage too
create policy "brand-assets: public favorites read" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'brand-assets'
    and exists (
      select 1 from public.images i join public.brands b on b.id = i.brand_id
      where i.storage_path = storage.objects.name and i.is_favorite and b.is_public
    )
  );
