-- Run manually after enabling pg_cron in Supabase Dashboard > Database > Extensions.
-- This is intentionally documentation, not an auto-applied migration.
select cron.schedule(
  'aura-ip-rate-limit-cleanup',
  '17 3 * * *',
  $begin
  delete from public.aura_ip_rate_limits where updated_at < now() - interval '48 hours';
  delete from public.aura_rate_limits where window_started_at < now() - interval '48 hours';
end$
);
