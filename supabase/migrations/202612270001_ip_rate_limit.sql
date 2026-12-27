-- AURA security hardening: IP-level abuse protection.
-- Run in Supabase SQL Editor after reviewing the existing schema.
-- IP addresses are HMAC-SHA256 hashed by the server; raw IPs are never stored.

create table if not exists public.aura_ip_rate_limits (
  ip_hash text primary key check (length(ip_hash) = 64),
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.aura_ip_rate_limits enable row level security;
revoke all on table public.aura_rate_limits from public, anon, authenticated;
revoke all on table public.aura_ip_rate_limits from public, anon, authenticated;

create or replace function public.consume_ip_rate_limit(
  p_ip_hash text,
  p_max_requests integer default 60,
  p_window_seconds integer default 600
)
returns table(allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_started timestamptz;
  v_count integer;
  v_now timestamptz := now();
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_ip_hash is null or p_ip_hash !~ '^[a-f0-9]{64}$'
     or p_max_requests is null or p_max_requests < 1 or p_max_requests > 1000
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit arguments' using errcode = '22023';
  end if;

  insert into public.aura_ip_rate_limits(ip_hash, window_started_at, request_count, updated_at)
  values (p_ip_hash, v_now, 1, v_now)
  on conflict (ip_hash) do update
    set window_started_at = case
          when aura_ip_rate_limits.window_started_at
               + make_interval(secs => p_window_seconds) <= v_now then v_now
          else public.aura_ip_rate_limits.window_started_at
        end,
        request_count = case
          when public.aura_ip_rate_limits.window_started_at
               + make_interval(secs => p_window_seconds) <= v_now then 1
          else least(aura_ip_rate_limits.request_count + 1, p_max_requests + 1)
        end,
        updated_at = v_now
  returning aura_ip_rate_limits.window_started_at,
            aura_ip_rate_limits.request_count
       into v_started, v_count;

  return query select
    v_count <= p_max_requests,
    greatest(0, p_max_requests - v_count),
    v_started + make_interval(secs => p_window_seconds);
end;
$$;

revoke all on function public.consume_ip_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_ip_rate_limit(text, integer, integer) to service_role;

-- Retain only a short operational window; schedule this statement daily
-- with Supabase Cron after enabling pg_cron:
-- delete from public.aura_ip_rate_limits where updated_at < now() - interval '2 days';
