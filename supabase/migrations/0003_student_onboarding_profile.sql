alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists secondary_email text,
  add column if not exists student_code text,
  add column if not exists username text,
  add column if not exists language text,
  add column if not exists heard_from text,
  add column if not exists experience_level text,
  add column if not exists purpose text,
  add column if not exists onboarding_completed boolean not null default false;

create unique index if not exists profiles_username_lower_idx
  on public.profiles (lower(username))
  where username is not null;

grant update (
  full_name,
  first_name,
  last_name,
  secondary_email,
  student_code,
  username,
  language,
  heard_from,
  experience_level,
  purpose,
  onboarding_completed
) on public.profiles to authenticated;
