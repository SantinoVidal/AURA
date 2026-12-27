-- AURA: make per-user rate limiting callable only by trusted server functions.
drop function if exists public.consume_data_analysis_rate_limit(integer, integer);

create or replace function public.consume_data_analysis_rate_limit(
  p_user_id uuid,
  p_max_requests integer default 10,
  p_window_seconds integer default 600
)
returns table(allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_now timestamptz;
  v_started_at timestamptz;
  v_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null
     or p_max_requests is null or p_max_requests < 1 or p_max_requests > 100
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit arguments' using errcode = '22023';
  end if;
  v_now := clock_timestamp();
  insert into public.aura_rate_limits as limits (user_id, window_started_at, request_count)
  values (p_user_id, v_now, 1)
  on conflict (user_id) do update
  set
    window_started_at = case
      when limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
      then v_now else limits.window_started_at end,
    request_count = case
      when limits.window_started_at + make_interval(secs => p_window_seconds) <= v_now
      then 1 else least(limits.request_count + 1, p_max_requests + 1) end
  returning limits.window_started_at, limits.request_count
  into v_started_at, v_count;
  return query
  select v_count <= p_max_requests,
         greatest(p_max_requests - v_count, 0),
         v_started_at + make_interval(secs => p_window_seconds);
end;
$function$;

revoke all on function public.consume_data_analysis_rate_limit(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_data_analysis_rate_limit(uuid, integer, integer) to service_role;

revoke all on table public.aura_rate_limits, public.aura_ip_rate_limits from public, anon, authenticated, service_role;
revoke all on table public.clients, public.data_analyses, public.diagnoses,
  public.diagnosis_versions, public.projects from public, anon;
revoke references, trigger, truncate on table public.clients, public.data_analyses,
  public.diagnoses, public.diagnosis_versions, public.projects from authenticated;
grant select, insert, update, delete on table public.clients, public.data_analyses,
  public.diagnoses, public.diagnosis_versions, public.projects to authenticated;

-- Temporary compatibility RPC for production functions deployed before this migration.
-- Parameters are fixed so authenticated clients cannot reset or weaken the quota.
create or replace function public.consume_data_analysis_rate_limit(
  p_max_requests integer default 10,
  p_window_seconds integer default 600
)
returns table(allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_now timestamptz := clock_timestamp();
  v_started_at timestamptz;
  v_count integer;
begin
  if auth.role() <> 'authenticated' then
    raise exception 'authenticated role required' using errcode = '42501';
  end if;
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_max_requests <> 10 or p_window_seconds <> 600 then
    raise exception 'rate limit parameters are fixed' using errcode = '22023';
  end if;
  insert into public.aura_rate_limits as limits (user_id, window_started_at, request_count)
  values (v_user_id, v_now, 1)
  on conflict (user_id) do update
  set
    window_started_at = case
      when limits.window_started_at + interval '10 minutes' <= v_now
      then v_now else limits.window_started_at end,
    request_count = case
      when limits.window_started_at + interval '10 minutes' <= v_now
      then 1 else least(limits.request_count + 1, 11) end
  returning limits.window_started_at, limits.request_count
  into v_started_at, v_count;
  return query
  select v_count <= 10, greatest(10 - v_count, 0),
         v_started_at + interval '10 minutes';
end;
$function$;

revoke all on function public.consume_data_analysis_rate_limit(integer, integer) from public, anon, authenticated;
grant execute on function public.consume_data_analysis_rate_limit(integer, integer) to authenticated;
