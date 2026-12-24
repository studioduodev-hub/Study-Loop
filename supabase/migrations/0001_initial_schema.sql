create extension if not exists vector with schema extensions;
create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text);
create table public.user_roles (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null default 'student' check (role in ('student','teacher','admin')));
create table public.admissions (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  full_name text not null, study_level text not null, subjects text not null, goal text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')));
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  invite_code text not null unique default replace(gen_random_uuid()::text,'-',''));
create table public.enrollments (
  course_id uuid references public.courses on delete cascade,
  user_id uuid references auth.users on delete cascade,
  primary key (course_id, user_id));
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  title text not null, storage_path text not null,
  status text not null default 'uploaded' check (status in ('uploaded','processing','ready','failed')));
create table public.material_chunks (
  id bigint generated always as identity primary key,
  material_id uuid not null references public.materials on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  page int, content text not null, embedding extensions.vector(768));
create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid not null references public.courses on delete cascade);
create table public.chat_messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.chat_sessions on delete cascade,
  sender text not null check (sender in ('student','neon')),
  content text not null, sources jsonb, created_at timestamptz not null default now());
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  topic text not null);
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes on delete cascade,
  prompt text not null, options jsonb not null);
create table public.answer_keys (
  question_id uuid primary key references public.questions on delete cascade,
  correct_option int not null, explanation text not null);
create table public.attempts (
  quiz_id uuid references public.quizzes on delete cascade,
  user_id uuid references auth.users on delete cascade,
  score int not null, total int not null,
  primary key (quiz_id, user_id));
create table public.topic_progress (
  user_id uuid references auth.users on delete cascade,
  course_id uuid references public.courses on delete cascade,
  topic text, percent int not null check (percent between 0 and 100),
  primary key (user_id, course_id, topic));
create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  title text not null, due_date date not null default current_date,
  done boolean not null default false);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null, body text not null,
  solved boolean not null default false, hidden boolean not null default false,
  unique (id, course_id));
create table public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null, course_id uuid not null,
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null, hidden boolean not null default false,
  foreign key (post_id, course_id) references public.posts (id, course_id) on delete cascade);

create function private.owns_course(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.courses where id = cid and owner_id = auth.uid()); $$;
create function private.can_access_course(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.owns_course(cid) or exists (select 1 from public.enrollments
    where course_id = cid and user_id = auth.uid()); $$;
create function private.shares_course(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.courses c where private.can_access_course(c.id)
    and (c.owner_id = other or exists (select 1 from public.enrollments e
      where e.course_id = c.id and e.user_id = other))); $$;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data ->> 'full_name');
  insert into public.user_roles (user_id) values (new.id);
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

do $$ declare t text; begin
  foreach t in array array['profiles','user_roles','admissions','courses','enrollments','materials',
    'material_chunks','chat_sessions','chat_messages','quizzes','questions','answer_keys',
    'attempts','topic_progress','study_tasks','posts','replies'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.profiles, public.user_roles, public.admissions, public.courses,
  public.enrollments, public.materials, public.material_chunks, public.chat_sessions,
  public.chat_messages, public.quizzes, public.questions, public.attempts,
  public.topic_progress, public.study_tasks, public.posts, public.replies to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant insert (full_name, study_level, subjects, goal) on public.admissions to authenticated;
grant insert (title), update (title), delete on public.courses to authenticated;
grant insert (course_id, title, storage_path), update (title), delete on public.materials to authenticated;
grant insert (course_id), delete on public.chat_sessions to authenticated;
grant insert (course_id, title, due_date), update (title, due_date, done), delete on public.study_tasks to authenticated;
grant insert (course_id, title, body), update (title, body, solved), delete on public.posts to authenticated;
grant insert (post_id, course_id, body), update (body), delete on public.replies to authenticated;

create policy p_read on public.profiles for select to authenticated
  using (id = auth.uid() or private.shares_course(id));
create policy p_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy r_read on public.user_roles for select to authenticated using (user_id = auth.uid());
create policy a_read on public.admissions for select to authenticated using (user_id = auth.uid());
create policy a_insert on public.admissions for insert to authenticated with check (user_id = auth.uid());
create policy c_read on public.courses for select to authenticated
  using (owner_id = auth.uid() or private.can_access_course(id));
create policy c_insert on public.courses for insert to authenticated with check (owner_id = auth.uid());
create policy c_update on public.courses for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy c_delete on public.courses for delete to authenticated using (owner_id = auth.uid());
create policy e_read on public.enrollments for select to authenticated
  using (user_id = auth.uid() or private.owns_course(course_id));
create policy m_read on public.materials for select to authenticated
  using (private.can_access_course(course_id));
create policy m_write on public.materials for all to authenticated
  using (private.owns_course(course_id))
  with check (private.owns_course(course_id)
    and storage_path like auth.uid()::text || '/' || course_id::text || '/%');
create policy mc_read on public.material_chunks for select to authenticated
  using (private.can_access_course(course_id));
create policy cs_all on public.chat_sessions for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and private.can_access_course(course_id));
create policy cm_read on public.chat_messages for select to authenticated
  using (exists (select 1 from public.chat_sessions s where s.id = session_id and s.user_id = auth.uid()));
create policy q_read on public.quizzes for select to authenticated
  using (private.can_access_course(course_id));
create policy qs_read on public.questions for select to authenticated
  using (exists (select 1 from public.quizzes q where q.id = quiz_id));
create policy at_read on public.attempts for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.quizzes q
    where q.id = quiz_id and private.owns_course(q.course_id)));
create policy tp_read on public.topic_progress for select to authenticated
  using (user_id = auth.uid() or private.owns_course(course_id));
create policy st_all on public.study_tasks for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and private.can_access_course(course_id));
create policy po_read on public.posts for select to authenticated
  using (private.can_access_course(course_id)
    and (not hidden or author_id = auth.uid() or private.owns_course(course_id)));
create policy po_insert on public.posts for insert to authenticated
  with check (author_id = auth.uid() and private.can_access_course(course_id));
create policy po_update on public.posts for update to authenticated
  using (author_id = auth.uid() and private.can_access_course(course_id))
  with check (author_id = auth.uid());
create policy po_delete on public.posts for delete to authenticated using (author_id = auth.uid());
create policy re_read on public.replies for select to authenticated
  using (private.can_access_course(course_id)
    and (not hidden or author_id = auth.uid() or private.owns_course(course_id)));
create policy re_insert on public.replies for insert to authenticated
  with check (author_id = auth.uid() and private.can_access_course(course_id));
create policy re_update on public.replies for update to authenticated
  using (author_id = auth.uid() and private.can_access_course(course_id))
  with check (author_id = auth.uid());
create policy re_delete on public.replies for delete to authenticated using (author_id = auth.uid());

create function public.match_chunks(cid uuid, query_embedding extensions.vector(768), match_count int default 5)
returns table (material_id uuid, page int, content text)
language sql stable security invoker set search_path = public, extensions as $$
  select material_id, page, content from public.material_chunks
  where course_id = cid order by embedding <=> query_embedding limit least(match_count, 10); $$;
revoke execute on function public.match_chunks from public, anon;
grant execute on function public.match_chunks to authenticated;

insert into storage.buckets (id, name, public) values ('materials','materials',false);
create policy own_files on storage.objects for all to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = auth.uid()::text);
