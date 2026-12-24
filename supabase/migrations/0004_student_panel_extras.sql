alter table public.profiles
  add column if not exists neon_training_notes text;

grant update (neon_training_notes) on public.profiles to authenticated;

create table if not exists public.video_lectures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid references public.courses on delete cascade,
  title text not null,
  youtube_url text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists video_lectures_user_id_idx
  on public.video_lectures (user_id);

alter table public.video_lectures enable row level security;
revoke all on public.video_lectures from anon, authenticated;
grant all on public.video_lectures to service_role;
grant select, update (title, youtube_url, notes), delete on public.video_lectures to authenticated;
grant insert (course_id, title, youtube_url, notes) on public.video_lectures to authenticated;

create policy vl_all on public.video_lectures
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
