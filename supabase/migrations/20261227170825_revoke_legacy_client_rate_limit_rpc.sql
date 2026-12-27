-- The browser no longer calls this compatibility RPC. Both active Netlify
-- functions call the service-role overload after validating the user's JWT.
-- Remove client execution so the SECURITY DEFINER function is not exposed.
revoke all on function public.consume_data_analysis_rate_limit(integer, integer)
from public, anon, authenticated;
