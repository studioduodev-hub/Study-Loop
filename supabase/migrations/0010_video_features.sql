-- 0010_video_features.sql
-- Adds Study Set customization (color, icon_name), Study Plan Syllabus/Exam Date,
-- and Audio Recaps storage with strict Row-Level Security.

alter table public.courses
  add column if not exists color text not null default 'stone',
  add column if not exists icon_name text not null default 'book',
  add column if not exists syllabus_notes text not null default '',
  add column if not exists exam_date date null;

create table if not exists public.audio_recaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid null references public.courses(id) on delete set null,
  title text not null,
  script text not null,
  duration_seconds integer not null default 120,
  created_at timestamptz not null default now()
);

create index if not exists idx_audio_recaps_user_created
  on public.audio_recaps (user_id, created_at desc);

alter table public.audio_recaps enable row level security;

drop policy if exists "audio_recaps_select_own" on public.audio_recaps;
create policy "audio_recaps_select_own"
  on public.audio_recaps
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "audio_recaps_insert_own" on public.audio_recaps;
create policy "audio_recaps_insert_own"
  on public.audio_recaps
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "audio_recaps_delete_own" on public.audio_recaps;
create policy "audio_recaps_delete_own"
  on public.audio_recaps
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.audio_recaps to authenticated;
