-- COCI VIBES database setup (Supabase SQL Editor)
-- Run this entire file once. It is safe to re-run.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  artist_name text not null default '',
  role text not null default 'artist' check (role in ('artist','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.releases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  artist_name text not null,
  title text not null,
  release_type text not null check (release_type in ('Single','EP','Album')),
  release_date date not null,
  audio_path text not null,
  artwork_path text not null,
  platforms text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','in_review','approved','rejected','delivered')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.royalty_statements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period text not null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  currency text not null default 'USD',
  status text not null default 'reported',
  source text,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('starter','pro','label')),
  amount_minor integer not null check (amount_minor > 0),
  currency text not null default 'USD',
  provider text not null default 'flutterwave',
  provider_reference text unique,
  status text not null default 'pending' check (status in ('pending','successful','failed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists releases_user_created_idx on public.releases(user_id, created_at desc);
create index if not exists royalties_user_created_idx on public.royalty_statements(user_id, created_at desc);
create index if not exists payments_user_created_idx on public.payment_orders(user_id, created_at desc);

create or replace function public.coci_is_admin()
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.coci_handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, artist_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'artist_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists coci_on_auth_user_created on auth.users;
create trigger coci_on_auth_user_created
after insert on auth.users
for each row execute procedure public.coci_handle_new_user();

alter table public.profiles enable row level security;
alter table public.releases enable row level security;
alter table public.royalty_statements enable row level security;
alter table public.payment_orders enable row level security;

drop policy if exists "profile owner or admin can read" on public.profiles;
create policy "profile owner or admin can read" on public.profiles
for select to authenticated using (id = auth.uid() or public.coci_is_admin());

drop policy if exists "profile owner can update artist name" on public.profiles;
create policy "profile owner can update artist name" on public.profiles
for update to authenticated using (id = auth.uid())
with check (id = auth.uid() and role = 'artist');

drop policy if exists "artists read own releases" on public.releases;
create policy "artists read own releases" on public.releases
for select to authenticated using (user_id = auth.uid() or public.coci_is_admin());

drop policy if exists "artists submit own releases" on public.releases;
create policy "artists submit own releases" on public.releases
for insert to authenticated with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "admins manage releases" on public.releases;
create policy "admins manage releases" on public.releases
for update to authenticated using (public.coci_is_admin())
with check (public.coci_is_admin());

drop policy if exists "artists read own royalty statements" on public.royalty_statements;
create policy "artists read own royalty statements" on public.royalty_statements
for select to authenticated using (user_id = auth.uid() or public.coci_is_admin());

drop policy if exists "admins manage royalty statements" on public.royalty_statements;
create policy "admins manage royalty statements" on public.royalty_statements
for all to authenticated using (public.coci_is_admin())
with check (public.coci_is_admin());

drop policy if exists "artists read own payment orders" on public.payment_orders;
create policy "artists read own payment orders" on public.payment_orders
for select to authenticated using (user_id = auth.uid() or public.coci_is_admin());

drop policy if exists "admins manage payment orders" on public.payment_orders;
create policy "admins manage payment orders" on public.payment_orders
for all to authenticated using (public.coci_is_admin())
with check (public.coci_is_admin());

-- Private storage bucket for audio and artwork. Files live under {auth.uid()}/{release-folder}/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('release-assets', 'release-assets', false, 104857600,
  array['audio/mpeg','audio/wav','audio/mp4','audio/aac','audio/flac','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 104857600;

drop policy if exists "artists upload into own folder" on storage.objects;
create policy "artists upload into own folder" on storage.objects
for insert to authenticated with check (
  bucket_id = 'release-assets' and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "artists read own files or admins read all" on storage.objects;
create policy "artists read own files or admins read all" on storage.objects
for select to authenticated using (
  bucket_id = 'release-assets' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.coci_is_admin()
  )
);

drop policy if exists "artists update own files" on storage.objects;
create policy "artists update own files" on storage.objects
for update to authenticated using (
  bucket_id = 'release-assets' and (storage.foldername(name))[1] = auth.uid()::text
) with check (
  bucket_id = 'release-assets' and (storage.foldername(name))[1] = auth.uid()::text
);

-- After registering your own artist account, promote that account to admin manually:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_ADMIN_EMAIL');
