-- Read-only verification for Siddhartha Information System V4.0.
-- This query does not change any data.

select
  p.user_id,
  p.username,
  p.full_name,
  p.role,
  p.classes,
  p.active,
  (s.id is not null) as school_state_ready,
  coalesce(s.revision, 0) as current_revision,
  exists(select 1 from public.school_leave_settings ls where ls.id = 'main') as leave_settings_ready,
  to_regclass('public.leave_applications') is not null as leave_table_ready,
  to_regclass('public.school_holidays') is not null as school_holidays_ready
from public.school_profiles p
left join public.school_state s on s.id = 'main'
where p.username = 'admin';

-- Staff roles and class assignments:
select username, full_name, role, classes, active
from public.school_profiles
where active = true
order by role, username;
