-- Remove rate-limit metadata older than 48 hours once per day.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.unschedule(jobid)
from cron.job
where jobname = 'aura-rate-limit-cleanup';

select cron.schedule(
  'aura-rate-limit-cleanup',
  '17 3 * * *',
  $job$
    delete from public.aura_ip_rate_limits
    where updated_at < now() - interval '48 hours';
    delete from public.aura_rate_limits
    where window_started_at < now() - interval '48 hours';
  $job$
);
