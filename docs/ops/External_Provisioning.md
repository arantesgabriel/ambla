# External provisioning checklist

The repository implementation is account-ready. Do not put credentials in Git. Provision **staging first**, run the full-stack and authenticated post-deploy gates, then repeat for production.

## 1. Railway, PostgreSQL, and DNS

1. Create one Railway project in `us-east4` with staging and production environments.
2. Add PostgreSQL 18 plus Web, API, and Worker services using `deploy/railway/*.toml` and `deploy/Dockerfile.*`.
3. Set `DATABASE_URL` on API and Worker; API is the only migration owner.
4. Set `AUTH_SECRET`, `API_PUBLIC_URL`, `WEB_APP_URL`, `CORS_ORIGINS`, and the public Web build variables.
5. Attach the owned HTTPS domains, then update API/Web URLs and CORS to those exact origins.
6. Require `/health/live` on all runtimes and verify API/Worker `/health/ready`.

Reference: [Railway deployment documentation](https://docs.railway.com/guides/deployments).

## 2. Google Maps Platform

1. Create a billing-enabled Google Cloud project.
2. Enable Maps JavaScript API, Places API (New), Routes API, and Weather API.
3. Create a **browser key** restricted to the staging/production HTTPS referrers and only Maps JavaScript + Places library; set `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` at Web image build time.
4. Create a separate **server key** restricted to API egress IPs where available and only Places, Routes, and Weather; set `GOOGLE_MAPS_SERVER_KEY` on API.
5. Set quotas/budget alerts, then verify Places search, map markers, route planning, Weather, fuel price fallback, and Search Along Route.

Reference: [Google Maps API key security](https://developers.google.com/maps/api-security-best-practices).

## 3. Google sign-in

1. Configure the OAuth consent screen on the owned domain, including public home, privacy, and terms URLs.
2. Create a Web application OAuth client.
3. Register the exact Better Auth callback URL under the public API origin and the exact Web JavaScript origin.
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on API only.
5. Test a new Google account and confirm `/v1/me.authProvider` is `google`.

Reference: [Google OAuth 2.0 for web applications](https://developers.google.com/identity/protocols/oauth2).

## 4. Resend Magic Link email

1. Create a Resend account, add the sending domain, and publish the required DNS records.
2. Wait for domain verification; use a sender on that verified domain.
3. Create a restricted production API key and set `RESEND_API_KEY` plus `MAGIC_LINK_EMAIL_FROM` on API.
4. Send to an external mailbox, follow the link once, verify expiry/replay rejection, and inspect delivery/bounce status without logging the token.

Reference: [Resend API authentication and base URL](https://resend.com/docs/api-reference/introduction).

## 5. OpenRouter

1. Create the organization/workspace and a production key with a hard monthly spend limit.
2. Disable prompt logging and input/output use in account privacy settings.
3. Enforce ZDR and provider data collection denial.
4. Set `OPENROUTER_API_KEY` and `OPENROUTER_APPROVED_PROVIDERS=novita,deepinfra` on API and Worker.
5. Verify both canonical models against OpenRouter's current ZDR endpoint directory before launch; if the approved endpoint set changes, update it through review rather than widening routing silently.
6. Run Ask Ambla plus one complex job; confirm only metadata reaches telemetry and manual planning remains available during forced provider failure.

References: [OpenRouter ZDR](https://openrouter.ai/docs/guides/features/zdr) and [provider routing](https://openrouter.ai/docs/guides/routing/provider-selection).

## 6. Sentry and operational alerts

1. Create separate `ambla-web`, `ambla-api`, and `ambla-worker` projects in the selected data region.
2. Set `NEXT_PUBLIC_SENTRY_DSN` at Web build time and `SENTRY_DSN`/`SENTRY_ENVIRONMENT` on API and Worker.
3. Route `core-5xx`, `db-unavailable`, `critical-job-failure-burst`, and `provider-spend-near-limit` messages to the human operator destination.
4. Trigger one staging 5xx and one failed job; verify correlation tags and the absence of tokens, coordinates, confirmation codes, or prompts.

Reference: [Sentry alerts documentation](https://docs.sentry.io/product/alerts/).

## 7. External encrypted backups

1. Enable Railway volume backups and PITR.
2. Provision a durable object-ingest destination outside the Railway project, with a write-only token.
3. Add GitHub Actions secrets `AMBLA_BACKUP_DATABASE_URL`, `AMBLA_BACKUP_ENCRYPTION_KEY`, `AMBLA_BACKUP_UPLOAD_URL`, and `AMBLA_BACKUP_UPLOAD_TOKEN`.
4. Run `.github/workflows/backup.yml` manually, verify the encrypted object outside Railway, then allow its daily schedule.
5. Restore into a sibling database and run the authenticated smoke. Record the first restore drill; never mark a dump verified merely because upload succeeded.

## Final staging checkpoint

Run, in order:

```text
pnpm verify
pnpm test:fullstack
AMBLA_SMOKE_SESSION_COOKIE=... AMBLA_SMOKE_ORIGIN=https://app.example node tooling/release/post-deploy-smoke.mjs
pnpm check:closed-alpha
```

Then complete device dogfood and the restore drill. Those human results cannot be generated by CI.
