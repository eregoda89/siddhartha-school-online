-- SIS 4.1.0: private staff chat, class groups and whole-school group.
-- Student/parent phone numbers remain in school_state JSON and are not exposed to chat members.
-- All chat reads/writes and attachment access go through the authenticated school-api Edge Function.

create table if not exists public.sis_chat_messages (
  id uuid primary key default gen_random_uuid(),
  group_type text not null check (group_type in ('school', 'class')),
  class_name text,
  sender_id uuid references public.school_profiles(user_id) on delete set null,
  sender_username text not null,
  sender_full_name text not null,
  message text not null default '',
  is_announcement boolean not null default false,
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  created_at timestamptz not null default now(),
  constraint sis_chat_group_shape check (
    (group_type = 'school' and class_name is null) or
    (group_type = 'class' and class_name is not null)
  ),
  constraint sis_chat_message_length check (char_length(message) <= 4000),
  constraint sis_chat_message_content check (message <> '' or attachment_path is not null)
);

create index if not exists sis_chat_messages_group_time_idx
  on public.sis_chat_messages (group_type, class_name, created_at desc);
create index if not exists sis_chat_messages_sender_time_idx
  on public.sis_chat_messages (sender_id, created_at desc);

create table if not exists public.sis_chat_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.school_profiles(user_id) on delete cascade,
  group_key text not null,
  group_type text not null check (group_type in ('school', 'class')),
  class_name text,
  last_read_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sis_chat_read_group_shape check (
    (group_type = 'school' and class_name is null and group_key = 'school') or
    (group_type = 'class' and class_name is not null and group_key = 'class:' || class_name)
  ),
  constraint sis_chat_reads_user_group_unique unique (user_id, group_key)
);

alter table public.sis_chat_messages enable row level security;
alter table public.sis_chat_reads enable row level security;

-- No direct browser access: the Edge Function uses the service role after checking
-- the caller's active school profile and class assignment on every request.
revoke all on public.sis_chat_messages from anon, authenticated;
revoke all on public.sis_chat_reads from anon, authenticated;
grant all on public.sis_chat_messages to service_role;
grant all on public.sis_chat_reads to service_role;

-- Private bucket. No public read policy is created; signed URLs are short-lived
-- and are issued only after the Edge Function verifies chat-group membership.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sis-chat-attachments',
  'sis-chat-attachments',
  false,
  5242880,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'text/plain',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = excluded.allowed_mime_types;

comment on table public.sis_chat_messages is
  'SIS 4.1.0 staff messages for class groups and the whole-school group; access only through school-api.';
comment on table public.sis_chat_reads is
  'Per-user last-read timestamps used for chat unread counts; access only through school-api.';
