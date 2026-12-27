-- AURA Supabase security audit (read-only).
-- Run in Supabase SQL Editor. Review every result before changing grants/policies.

-- 1) All public tables: RLS state and FORCE RLS.
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and n.nspname in ('public','storage')
order by 1,2;

-- 2) Every RLS policy, including permissive/restrictive mode and roles.
select schemaname, tablename, policyname, permissive, roles,
       cmd, qual, with_check
from pg_policies
where schemaname in ('public','storage')
order by schemaname, tablename, policyname;

-- 3) Explicit table privileges by role.
select table_schema, table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema in ('public','storage')
  and grantee in ('anon','authenticated','service_role','PUBLIC')
order by table_schema, table_name, grantee, privilege_type;

-- 4) Storage buckets and public exposure.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by name;

-- 5) Storage object policies.
select *
from pg_policies
where schemaname = 'storage'
order by tablename, policyname;

-- 6) Functions with SECURITY DEFINER and their execute grants.
select n.nspname as schema_name, p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname;

-- 7) Views/materialized views and whether they bypass caller RLS.
select schemaname, viewname, viewowner, definition
from pg_views
where schemaname = 'public'
order by viewname;

-- 8) Check sensitive columns that should never be exposed through anon/authenticated.
select table_schema, table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and (
    column_name ilike '%secret%' or column_name ilike '%token%'
    or column_name ilike '%password%' or column_name ilike '%api_key%'
  )
order by table_name, ordinal_position;
