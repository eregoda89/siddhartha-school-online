-- SIS 4.2.0: staff notifications and private school backup history.
create table if not exists public.sis_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  kind text not null default 'info',
  related_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists sis_notifications_recipient_created_idx
  on public.sis_notifications (recipient_id, created_at desc);
alter table public.sis_notifications enable row level security;
revoke all on public.sis_notifications from anon, authenticated;
grant all on public.sis_notifications to service_role;

create table if not exists public.sis_backup_history (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  created_by uuid not null references auth.users(id),
  file_size_bytes bigint not null default 0,
  format_version text not null default 'SIS_BACKUP_V1',
  created_at timestamptz not null default now()
);
create index if not exists sis_backup_history_created_idx
  on public.sis_backup_history (created_at desc);
alter table public.sis_backup_history enable row level security;
revoke all on public.sis_backup_history from anon, authenticated;
grant all on public.sis_backup_history to service_role;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('sis-school-backups','sis-school-backups',false,26214400,array['application/json'])
on conflict (id) do update set public=false,file_size_limit=26214400,allowed_mime_types=excluded.allowed_mime_types;
