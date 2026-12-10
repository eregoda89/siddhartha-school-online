-- Siddhartha Central College - Online School App
-- Run this whole file in Supabase SQL Editor before deploying the Edge Function.

create table if not exists public.school_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  role text not null check (role in ('admin', 'teacher', 'assistant')),
  classes text[] not null default '{}',
  staff_id text not null default '',
  phone text not null default '',
  contact_email text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.school_state (
  id text primary key check (id = 'main'),
  data jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.school_events (
  id bigint generated always as identity primary key,
  revision bigint not null,
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

insert into public.school_state (id, data, revision)
values (
  'main',
  jsonb_build_object(
    'version', 1,
    'year', extract(year from now())::integer,
    'years', '{}'::jsonb,
    'users', '[]'::jsonb,
    'notes', '{}'::jsonb
  ),
  1
)
on conflict (id) do nothing;

-- All school data and profiles are accessed through the authenticated Edge Function.
-- Do not add public SELECT/INSERT/UPDATE policies to these two tables.
alter table public.school_profiles enable row level security;
alter table public.school_state enable row level security;

-- Realtime clients may see only a harmless change signal (revision + user id),
-- never the student records or marks themselves.
alter table public.school_events enable row level security;
drop policy if exists "Authenticated users can read school sync signals" on public.school_events;
create policy "Authenticated users can read school sync signals"
  on public.school_events for select to authenticated using (true);
grant select on public.school_events to authenticated;
grant all on public.school_profiles, public.school_state, public.school_events to service_role;
grant usage, select on sequence public.school_events_id_seq to service_role;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'school_events'
  ) then
    alter publication supabase_realtime add table public.school_events;
  end if;
exception when undefined_object then
  null;
end $$;

-- Bootstrap procedure:
-- 1) Create the first Auth user in Supabase Dashboard > Authentication > Users.
--    Email: admin@login.siddhartha.local; tick "Auto Confirm User".
-- 2) Copy that user's UUID and run the following statement with the real UUID.
--    Replace the example UUID before running; never use the example value.
--
-- insert into public.school_profiles (user_id, username, full_name, role, classes)
-- values ('00000000-0000-0000-0000-000000000000', 'admin', 'School Administrator', 'admin', '{}');
