-- VIT-AP Connect production schema for Supabase/PostgreSQL.
-- Run once in Supabase SQL Editor before deploying.

create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique,
  display_name text not null check (char_length(display_name) between 2 and 50),
  status text not null default 'idle' check (status in ('idle','waiting','matched','ended')),
  eligible boolean not null default false,
  is_banned boolean not null default false,
  match_id uuid null,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  user1_id uuid not null references public.users(id) on delete cascade,
  user2_id uuid not null references public.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','ended')),
  created_at timestamptz not null default now(),
  ended_at timestamptz null,
  check (user1_id <> user2_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  reporter_id uuid not null references public.users(id) on delete cascade,
  reported_user_id uuid not null references public.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  bucket_key text not null,
  bucket text not null,
  window_start timestamptz not null,
  count integer not null default 1
);

alter table public.matches drop constraint if exists users_match_fk;
alter table public.users drop constraint if exists users_match_id_fkey;
alter table public.users add constraint users_match_id_fkey foreign key (match_id) references public.matches(id) on delete set null;

create index if not exists users_waiting_idx on public.users(status, eligible, last_seen);
create index if not exists users_session_idx on public.users(session_id);
create index if not exists users_match_idx on public.users(match_id);
create index if not exists matches_users_idx on public.matches(user1_id, user2_id);
create index if not exists matches_status_idx on public.matches(status, created_at);
create index if not exists messages_match_created_idx on public.messages(match_id, created_at);
create index if not exists reports_created_idx on public.reports(created_at desc);
create index if not exists rate_limits_lookup_idx on public.rate_limits(bucket_key, bucket, window_start);

-- Atomic, concurrency-safe rate-limit consumption. The advisory lock is
-- transaction-scoped and keyed by the caller's bucket, so separate users do
-- not block one another while concurrent requests for the same bucket cannot
-- race past the configured limit.
create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_bucket text,
  p_limit integer,
  p_window_ms bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  used_count integer;
  cutoff timestamptz;
begin
  if p_limit <= 0 or p_window_ms <= 0 then
    return jsonb_build_object('allowed', false, 'remaining', 0);
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(coalesce(p_bucket_key, '') || ':' || coalesce(p_bucket, ''), 0)
  );

  cutoff := now() - (p_window_ms * interval '1 millisecond');

  select count(*)
    into used_count
  from public.rate_limits
  where bucket_key = p_bucket_key
    and bucket = p_bucket
    and window_start >= cutoff;

  if used_count >= p_limit then
    return jsonb_build_object('allowed', false, 'remaining', 0);
  end if;

  insert into public.rate_limits (bucket_key, bucket, window_start, count)
  values (p_bucket_key, p_bucket, now(), 1);

  return jsonb_build_object(
    'allowed', true,
    'remaining', greatest(0, p_limit - used_count - 1)
  );
end;
$$;

-- Atomic matchmaking. SECURITY DEFINER is safe here because the application
-- calls this only through the server-side Supabase service role.
create or replace function public.find_match(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate_id uuid;
  new_match_id uuid;
begin
  select u.id
    into candidate_id
  from public.users u
  where u.status = 'waiting'
    and u.eligible = true
    and u.is_banned = false
    and u.id <> p_user_id
    and u.last_seen > now() - interval '5 minutes'
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p_user_id and b.blocked_id = u.id)
         or (b.blocker_id = u.id and b.blocked_id = p_user_id)
    )
  order by u.last_seen asc
  for update skip locked
  limit 1;

  if candidate_id is null then
    return null;
  end if;

  insert into public.matches (user1_id, user2_id, status)
  values (p_user_id, candidate_id, 'active')
  returning id into new_match_id;

  update public.users
  set status = 'matched', match_id = new_match_id, last_seen = now()
  where id in (p_user_id, candidate_id);

  return new_match_id;
end;
$$;

-- RLS is enabled as defense-in-depth. The application uses the service role
-- only on the server, never in browser code.
alter table public.users enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.rate_limits enable row level security;

-- No anon/authenticated direct table access. Server API routes use the
-- service-role client and enforce authorization themselves.
revoke all on public.users from anon, authenticated;
revoke all on public.matches from anon, authenticated;
revoke all on public.messages from anon, authenticated;
revoke all on public.reports from anon, authenticated;
revoke all on public.blocks from anon, authenticated;
revoke all on public.rate_limits from anon, authenticated;
revoke execute on function public.find_match(uuid) from public, anon, authenticated;
grant execute on function public.find_match(uuid) to service_role;
revoke execute on function public.consume_rate_limit(text, text, integer, bigint) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, text, integer, bigint) to service_role;
