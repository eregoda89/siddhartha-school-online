-- SIS 4.3.0: explicit staff classification for Principal analytics and staff leave access.
-- Existing staff are marked unclassified until Principal/Admin reviews their profiles.
alter table public.school_profiles
  add column if not exists staff_category text not null default 'unclassified';

alter table public.school_profiles
  drop constraint if exists school_profiles_staff_category_check;

alter table public.school_profiles
  add constraint school_profiles_staff_category_check
  check (staff_category in ('teaching', 'non_academic', 'unclassified'));

create index if not exists school_profiles_staff_category_idx
  on public.school_profiles (staff_category, active);
