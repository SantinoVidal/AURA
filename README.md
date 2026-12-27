# AURA — Business Intelligence Consultant

AURA is a consultant-first workspace. Its signature capability, **Business-to-Technology Translation**, structures business challenges into requirements, data needs, analytical questions and proposed solutions.

## Run locally
Requirements: Docker + Docker Compose.

```bash
docker compose up --build
```

Frontend: http://localhost:5173  
Local development API: http://localhost:8000/docs

## Production architecture and security
- The published application uses Netlify Functions for AI operations.
- AI endpoints require a valid Supabase session and enforce shared per-user and per-IP limits before calling Gemini. The per-IP RPC is restricted to the server-side Supabase service role.
- Gemini credentials and `SUPABASE_SERVICE_ROLE_KEY` must exist only as server-side Netlify environment variables.
- Supabase's anon key is public by design; authorization depends on RLS and narrowly granted RPCs.
- The FastAPI service in `backend/` is a deterministic local development API. Docker Compose binds it to loopback only. **Do not deploy this service publicly**; it is not the production authenticated AI backend.
- Apply reviewed SQL migrations under `supabase/migrations/` in Supabase before deploying the matching functions. If the IP-limit migration is not applied, AI requests fail closed with HTTP 503.
- Configure `IP_RATE_LIMIT_SECRET` in Netlify to a long random secret. If omitted, the server-side Gemini key is used as an HMAC key; a dedicated secret is recommended.
- Review `docs/SUPABASE_SECURITY_AUDIT.sql` and `docs/PRIVACY_AND_DATA_RETENTION.md` before onboarding real customers.

## Important status
This is a development foundation, not a legally or independently security-certified product. Supabase Storage policies, grants, RLS isolation, data deletion workflows, provider retention and legal policy details require environment-level verification before public launch.

The consultant remains responsible for client discovery, validation, approvals and recommendations. AURA supports the consultant; it does not replace professional judgment.
