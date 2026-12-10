-- Sumiran: accounts update. Run once in Supabase → SQL Editor (safe to run again).
-- Stores each account's chosen tradition, mantra, settings and the mala in progress,
-- so they continue on every device and site where the person signs in.

create table if not exists public.profiles (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  settings    jsonb not null default '{}'::jsonb,
  current     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
