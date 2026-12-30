# Private beta release checklist

## Configuration

Hosting, domain, email vendor, beta allowlist, usage allowances, prices, retention periods and legal text require owner decisions. Keep access restricted at the ingress until these items and provider verification are complete. Replace the draft privacy and terms pages before opening registration.

- Build immutable images with the production targets of client/Dockerfile and server/Dockerfile. Record their digests together. The root Compose file is for development.
- Terminate HTTPS at the ingress and route to the unprivileged web container on 8080. Use the private DNS name server on port 5000 for the API. Keep the API inaccessible from the internet. Configure a trusted proxy chain and verify client IP throttling before launch. Keep the browser and API on one origin for strict refresh cookies.
- Inject server secrets from a secret manager. Set NODE_ENV to production, CLIENT_URL to the exact HTTPS origin, distinct signing secrets, SMTP and quota settings. Use dedicated authenticated TLS connections to MongoDB and Redis. Enable MongoDB transactions and backups, Redis persistence and noeviction. Workers run inside the API process. Start with one replica because IP rate counters are process local.
- Register the exact HTTPS origin for Google sign-in and the browser read-only YouTube grant. Verify both Data and Analytics APIs. Restrict test access. Validate current YouTube API policy, OAuth app verification, data retention and paid Gemini data handling before inviting real users.
- Set daily and monthly provider attempt caps and daily chat caps. Optional monthly and yearly test checkout needs matching plan IDs, price labels, cycles and per-plan allowances. Configure subscription webhooks at /api/v1/billing/webhook with a separate secret. Test activation, charged, pending, paused, resumed, halted, cancelled and completed events, including duplicates. Never enter live credentials.

## Smoke and monitoring

Run the full local checks and isolated transaction suite. Confirm /api/v1/health and /api/v1/ready return 200 through the ingress. Verify an unauthenticated /api/v1/account/export returns 401. Open /mine, /profile and /saved directly as a guest and check sign-in routing. Test email verification, login, refresh rotation, logout and password reset with a dedicated account.

Shuffle the video feed, open a channel and compare latest and top uploads. Save a channel and a video, edit your profile and verify persistence after signing in again. Connect a test YouTube account and verify analytics and subscriptions. Analyze a video, select requests from comments, draft a follow-up, test an original topic and restore a revision. Confirm a second account cannot read the first account’s resource IDs. Verify export and deletion only on disposable fixtures. Check revoked OAuth access and quota failures.

Collect JSON HTTP logs, queue age, retries, failed jobs, Redis eviction counts, error rates, readiness failures, database capacity and provider costs. Configure alerts to the designated on-call owner and exercise notification delivery before beta. Never collect bodies, URL parameters, authorization headers or cookies.

## Restore and rollback

Enable encrypted managed database snapshots with owner-approved retention, recovery objectives and access controls. Restore a snapshot into an isolated network with outbound mail, payments and provider calls disabled. Validate indexes, counts, source ownership and a representative draft. Apply the deletion ledger before switching traffic. Reconcile queued work with Mongo state before resuming workers. Record recovery time and verify data loss against the approved objectives. A disposable synthetic dump and restore only checks tooling.

For rollback, suspend ingress and drain active workers. Restore the prior image pair by digest and verify readiness and sign-in before routing traffic. Review schema compatibility and partial indexes first. If a restore is needed, preserve the current database, validate a separate restored copy and obtain approval before switching. Rotate exposed credentials and review queued operations before reopening.

## Optional Google identity

Set GOOGLE_SIGN_IN_CLIENT_ID to the Web client ID registered for the browser origin. A dedicated client ID is preferred. If absent, the Google Web client configured for YouTube is reused. Identity, read-only reports and caption permissions have separate flows. Check Google Identity Services popup login, returning login, wrong audience and expired tokens, matching verified accounts and normal password sign-in. Automatic linking requires a verified local email and Google authority over that email through Gmail or Workspace. A Google-only user can establish a password through the reset flow before deleting the account.

Run `bash scripts/container-smoke.sh` to build both images, run them on an internal Docker network with disposable MongoDB and Redis, and exercise API and browser routes through Nginx.

For the packaged web proxy alone set TRUSTED_PROXY_HOPS to 1. With one additional trusted TLS ingress that sets the original client address, use 2 and restrict web access to that ingress. Verify forwarded IP handling before accepting traffic. A direct development API defaults to zero.

Existing insights without source expiry metadata are hidden. Reanalyze those videos once after upgrade. A derived draft can become hidden when a comment import or caption expires. Export important work while its sources are current.
