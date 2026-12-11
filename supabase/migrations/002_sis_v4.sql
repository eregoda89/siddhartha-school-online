-- Siddhartha Information System V4.0
-- Run once in Supabase SQL Editor after 001_online_school.sql.

-- Extend school roles. Existing teachers who already have class assignments
-- become class teachers so their existing edit permissions are preserved.
alter table public.school_profiles
  drop constraint if exists school_profiles_role_check;

alter table public.school_profiles
  add constraint school_profiles_role_check
  check (role in ('admin', 'principal', 'class_teacher', 'teacher', 'assistant'));

alter table public.school_profiles
  add column if not exists designation text not null default '',
  add column if not exists subjects text[] not null default '{}',
  add column if not exists address text not null default '';

update public.school_profiles
set role = 'class_teacher', updated_at = now()
where role = 'teacher' and cardinality(classes) > 0;

-- Leave calculation is selected by the school before full-day requests are used.
-- NULL means the Principal/Admin has not selected Calendar Days or Working Days yet.
create table if not exists public.school_leave_settings (
  id text primary key check (id = 'main'),
  day_count_mode text check (day_count_mode in ('calendar_days', 'working_days')),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

insert into public.school_leave_settings (id, day_count_mode)
values ('main', null)
on conflict (id) do nothing;

create table if not exists public.school_holidays (
  holiday_date date primary key,
  label text not null default '',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.leave_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  full_name text not null,
  leave_type text not null check (leave_type in ('full_day', 'half_day', 'short_leave')),
  leave_category text not null check (leave_category in ('casual', 'medical', 'duty', 'other')),
  from_date date not null,
  to_date date not null,
  half_day_session text check (half_day_session in ('morning', 'afternoon')),
  start_time time,
  end_time time,
  duration_days numeric(7,2) not null default 0,
  duration_hours numeric(5,2) not null default 0,
  short_leave_month date,
  short_leave_slot smallint check (short_leave_slot in (1, 2)),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  principal_comment text not null default '',
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (to_date >= from_date),
  check (leave_type <> 'short_leave' or (short_leave_month is not null and short_leave_slot is not null and duration_hours > 0 and duration_hours <= 1)),
  check (leave_type <> 'half_day' or duration_days = 0.5)
);

create index if not exists leave_applications_user_date_idx
  on public.leave_applications (user_id, from_date desc);
create index if not exists leave_applications_status_date_idx
  on public.leave_applications (status, from_date desc);
create index if not exists leave_applications_monthly_short_idx
  on public.leave_applications (user_id, leave_type, from_date, status);

-- At most two pending/approved Short Leave occasions per staff member per month.
-- A rejected request releases its slot for another request in the same month.
create unique index if not exists leave_applications_short_slot_unique
  on public.leave_applications (user_id, short_leave_month, short_leave_slot)
  where leave_type = 'short_leave' and status in ('pending', 'approved');

-- All leave, holiday and settings data is accessed only through school-api.
alter table public.school_leave_settings enable row level security;
alter table public.school_holidays enable row level security;
alter table public.leave_applications enable row level security;

grant all on public.school_leave_settings to service_role;
grant all on public.school_holidays to service_role;
grant all on public.leave_applications to service_role;

-- Keep the existing school_events realtime signal for clients.
