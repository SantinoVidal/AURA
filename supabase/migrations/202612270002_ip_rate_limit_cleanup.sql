-- Daily maintenance for hashed IP rate-limit records (48-hour retention).
-- Enable pg_cron in Supabase Dashboard > Database > Extensions first.
-- Then schedule once:
select cron.schedule(
  'aura-ip-rate-limit-cleanup',
  '17 3 * * *',
  $$delete from public.aura_ip_rate_limits where updated_at < now() - interval '48 hours'$$
);
