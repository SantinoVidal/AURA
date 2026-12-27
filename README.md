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
- The Supabase anon key is public by design; authorization depends on RLS and narrowly granted RPCs.
- The FastAPI service in `backend/` is a deterministic local development API. Docker Compose binds it to loopback only. **Do not deploy this service publicly**; it is not the production authenticated AI backend.
- Apply reviewed SQL migrations under `supabase/migrations/` in Supabase before deploying the matching functions. If the IP-limit migration is not applied, AI requests fail closed with HTTP 503.
- Configure `IP_RATE_LIMIT_SECRET` in Netlify as a dedicated server-side random secret of at least 32 bytes. The IP rate limiter fails closed if this secret or `SUPABASE_SERVICE_ROLE_KEY` is missing; it never falls back to the public anon key.
- Keep `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `IP_RATE_LIMIT_SECRET` out of frontend variables, Git, and client bundles.
- Review `docs/SUPABASE_SECURITY_AUDIT.sql` and `docs/PRIVACY_AND_DATA_RETENTION.md` before onboarding real customers.

## Privacy and launch status
- The analysis module displays a consent notice before sending up to the first 100 rows and column profiles to Google Gemini.
- The full source file is processed in the browser; a sample of up to 100 rows and the analysis result are saved only if the user chooses to save the analysis.
- The privacy/retention document in `docs/` is an internal technical draft, not a published legal privacy policy or terms of service. Complete legal review, provider retention/transfer details, and the responsible party's required legal information before treating those documents as final.
- Account export and deletion workflows are implemented, but must be verified end-to-end with a disposable account before relying on them for customer onboarding.
- AURA is a development foundation, not a legally or independently security-certified product. Complete the production checklist, verify two-account data isolation, and review provider settings before public onboarding.

The consultant remains responsible for client discovery, validation, approvals and recommendations. AURA supports the consultant; it does not replace professional judgment.
