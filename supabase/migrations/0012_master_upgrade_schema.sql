-- 0012_master_upgrade_schema.sql
-- Adds Cultural Calendar preferences, 2025-2030 Calendar Events, Escalating Notifications,
-- Rich Direct Messages (stickers, files, quoted replies), Weekly Leaderboard Hall of Fame,
-- and Study Set fun/animal badge customization.

alter table public.profiles
  add column if not exists country_region text not null default 'Pakistan',
  add column if not exists calendar_tradition text not null default 'Muslim',
  add column if not exists last_active_at timestamptz not null default now(),
  add column if not exists notification_prefs jsonb not null default '{"exam": true, "clock": true, "inactivity": true, "birthday": true, "sound": true}'::jsonb,
  add column if not exists weekly_xp integer not null default 0,
  add column if not exists tests_passed integer not null default 0,
  add column if not exists week_key text not null default to_char(now() at time zone 'UTC', 'IYYY-"W"IW');

alter table public.courses
  add column if not exists fun_badge text not null default 'none',
  add column if not exists animal_badge text not null default 'none';

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id uuid null references public.courses(id) on delete set null,
  title text not null,
  event_type text not null default 'study' check (event_type in ('birthday', 'exam', 'study', 'deadline')),
  event_date date not null,
  start_time text not null default '09:00',
  acknowledged_at timestamptz null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_calendar_events_user_date
  on public.calendar_events (user_id, event_date asc);

alter table public.calendar_events enable row level security;

drop policy if exists "calendar_events_own" on public.calendar_events;
create policy "calendar_events_own"
  on public.calendar_events
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.calendar_events to authenticated;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'system' check (kind in ('birthday', 'exam', 'clock', 'inactivity', 'system')),
  title text not null,
  body text not null,
  href text not null default '/dashboard',
  dedupe_key text not null default '',
  read_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create unique index if not exists idx_notifications_user_dedupe
  on public.notifications (user_id, dedupe_key)
  where dedupe_key <> '';

alter table public.notifications enable row level security;

drop policy if exists "notifications_own" on public.notifications;
create policy "notifications_own"
  on public.notifications
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.notifications to authenticated;

alter table public.direct_messages
  add column if not exists sticker_id text null,
  add column if not exists attachment_name text null,
  add column if not exists attachment_url text null,
  add column if not exists reply_to_id uuid null references public.direct_messages(id) on delete set null,
  add column if not exists reply_preview text null;

grant select, insert, delete on public.direct_messages to authenticated;

create table if not exists public.weekly_hall_of_fame (
  week_key text primary key,
  winner_name text not null,
  winner_username text not null,
  winner_xp integer not null default 0,
  tests_passed integer not null default 0,
  recorded_at timestamptz not null default now()
);

alter table public.weekly_hall_of_fame enable row level security;

drop policy if exists "weekly_hall_of_fame_read" on public.weekly_hall_of_fame;
create policy "weekly_hall_of_fame_read"
  on public.weekly_hall_of_fame
  for select
  to authenticated
  using (true);

grant select on public.weekly_hall_of_fame to authenticated;

drop function if exists public.get_study_leaderboard(integer);

create function public.get_study_leaderboard(limit_n integer default 20)
returns table(
  id uuid,
  first_name text,
  username text,
  student_code text,
  xp_points integer,
  weekly_xp integer,
  tests_passed integer,
  streak_count integer,
  badges text[],
  week_key text
)
language sql
stable
security definer
set search_path = ''
as $function$
  SELECT
    p.id,
    p.first_name,
    p.username,
    p.student_code,
    p.xp_points,
    CASE
      WHEN p.week_key = to_char(now() at time zone 'UTC', 'IYYY-"W"IW') THEN p.weekly_xp
      ELSE 0
    END AS weekly_xp,
    p.tests_passed,
    p.streak_count,
    p.badges,
    to_char(now() at time zone 'UTC', 'IYYY-"W"IW') AS week_key
  FROM public.profiles p
  WHERE p.onboarding_completed = true
    AND p.show_on_leaderboard = true
    AND p.username IS NOT NULL
  ORDER BY weekly_xp DESC, p.tests_passed DESC, p.xp_points DESC, p.created_at ASC
  LIMIT GREATEST(1, LEAST(limit_n, 50));
$function$;

grant execute on function public.get_study_leaderboard(integer) to authenticated;
