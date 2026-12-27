# AURA — production readiness

This document separates automated controls from operational controls that require an owner, provider access, or a deliberate product decision. A green CI run is not proof that every production control is enabled.

## Automated controls in the repository

- GitHub Actions build, serverless security tests, and backend API tests.
- Weekly Dependabot updates for frontend npm, backend pip, and GitHub Actions dependencies.
- Scheduled production health checks every 30 minutes, plus manual execution.
- Health checks verify the production HTML, key security headers, and anonymous rejection by the protected analysis/translation endpoints.
- Netlify security headers are configured in `netlify.toml`.

## Required provider-side controls

### Supabase backups and recovery

1. Confirm the current plan's backup retention and whether point-in-time recovery is available.
2. If the plan does not provide a suitable automated backup/retention window, choose an upgrade or a supported encrypted external backup process.
3. Keep backups outside the production project and restrict access to the smallest possible set of administrators.
4. Never commit database dumps, credentials, service-role keys, or customer data to Git.
5. Perform a restore drill into a separate non-production project before claiming disaster recovery is tested.
6. Record the backup date, retention, restore point, operator, and restore result.

Do not run destructive restore tests against the production database.

### Netlify staging

1. Create a dedicated staging site or branch deploy.
2. Use a separate Supabase project for staging; never point staging at production customer data.
3. Configure staging-only environment variables in Netlify's deploy-context settings.
4. Keep `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `IP_RATE_LIMIT_SECRET` server-side only. The browser should receive only the Supabase URL and publishable/anon key.
5. Restrict staging access where possible and use synthetic test data.
6. Verify the staging deployment and its protected functions before promoting a change to production.

A Netlify Deploy Preview by itself is not an isolated staging environment if it shares production environment variables or the production database.

### Monitoring and incident response

- GitHub Actions production health workflow checks availability, security headers, and anonymous API rejection.
- Configure GitHub repository notifications so workflow failures reach the maintainer.
- For incidents: preserve timestamps and relevant request IDs; inspect Netlify function logs and Supabase Auth/Postgres logs; rotate affected server-side credentials if exposure is suspected; revoke affected sessions; document impact and recovery.
- Do not put tokens, personal data, or raw customer datasets in issues or logs.

## Release gate

Before inviting paying customers, verify and record:

- [ ] Production deployment is current and healthy.
- [ ] Staging uses an isolated database and secrets.
- [ ] Supabase backup retention is confirmed.
- [ ] A restore drill has succeeded outside production.
- [ ] Browser/device and keyboard/accessibility checks are completed.
- [ ] End-to-end user journeys are tested with disposable accounts and synthetic data.
- [ ] Load test covers expected concurrent users and AI/API rate limits.
- [ ] Error/uptime alert delivery is confirmed.
- [ ] Privacy notice and terms have received appropriate legal review.
- [ ] Rollback procedure is documented and rehearsed.

## Known non-applicable controls today

- Password hashing and password-leak checks: AURA's public sign-in is Google OAuth only; no password sign-in is offered.
- Webhook signature verification: no inbound third-party webhooks are currently configured.
- Payment verification: no payment provider is currently integrated.
- Background job queue and distributed cache: no current product requirement justifies adding these services yet.

Revisit these items when the corresponding features are introduced.
