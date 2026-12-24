create table public.daily_usage (
  user_id uuid not null references auth.users on delete cascade,
  usage_date date not null default ((now() at time zone 'utc')::date),
  kind text not null check (kind in ('neon', 'quiz', 'process')),
  count int not null default 0 check (count >= 0),
  primary key (user_id, usage_date, kind)
);

alter table public.daily_usage enable row level security;
revoke all on public.daily_usage from public, anon, authenticated;
grant all on public.daily_usage to service_role;

create or replace function public.consume_daily_quota(
  p_user_id uuid,
  p_kind text,
  p_limit int
)
returns table (allowed boolean, used_count int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_new_count int;
begin
  if p_kind not in ('neon', 'quiz', 'process') then
    raise exception 'Invalid quota kind: %', p_kind;
  end if;
  if p_limit <= 0 then
    raise exception 'Limit must be positive';
  end if;

  insert into public.daily_usage (user_id, usage_date, kind, count)
  values (p_user_id, v_today, p_kind, 1)
  on conflict (user_id, usage_date, kind) do update
    set count = public.daily_usage.count + 1
    where public.daily_usage.count < p_limit
  returning public.daily_usage.count into v_new_count;

  if v_new_count is not null then
    return query select true, v_new_count;
  else
    select d.count into v_new_count
    from public.daily_usage d
    where d.user_id = p_user_id
      and d.usage_date = v_today
      and d.kind = p_kind;
    return query select false, coalesce(v_new_count, p_limit);
  end if;
end;
$$;

revoke all on function public.consume_daily_quota(uuid, text, int) from public, anon, authenticated;
grant execute on function public.consume_daily_quota(uuid, text, int) to service_role;
