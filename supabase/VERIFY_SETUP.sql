-- Read-only verification for the Siddhartha Online School project.
-- This query does not change any data.

select
  p.user_id,
  p.username,
  p.full_name,
  p.role,
  p.classes,
  p.active,
  (s.id is not null) as school_state_ready,
  coalesce(s.revision, 0) as current_revision
from public.school_profiles p
left join public.school_state s on s.id = 'main'
where p.username = 'admin';
