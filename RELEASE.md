# Private beta release checklist

## Configuration

Hosting, domain, email vendor, beta allowlist, usage allowances, prices, retention periods and legal text require owner decisions. Keep access restricted at the ingress until these items and provider verification are complete. Replace the draft privacy and terms pages before opening registration.

- Build immutable images with the production targets of client/Dockerfile and server/Dockerfile. Record their digests together. The root Compose file is for development.
- Terminate HTTPS at the ingress and route to the unprivileged web container on 8080. Use the private DNS name server on port 5000 for the API. Keep the API inaccessible from the internet. Configure a trusted proxy chain and verify client IP throttling before launch. Keep the browser and API on one origin for strict refresh cookies.
- Inject server secrets from a secret manager. Set NODE_ENV to production, CLIENT_URL to the exact HTTPS origin, distinct signing secrets, SMTP and quota settings. Use dedicated authenticated TLS connections to MongoDB and Redis. Enable MongoDB transactions and backups, Redis persistence and noeviction. Workers run inside the API process. Start with one replica because IP rate counters are process local.
- Configure YouTube OAuth with the public HTTPS origin followed by /api/v1/channel/youtube/oauth/callback. Restrict test access. Validate current YouTube API policy, OAuth app verification, data retention and paid Gemini data handling before inviting real users.
- Set daily and monthly provider attempt caps and daily chat caps. Optional monthly and yearly test checkout needs matching plan IDs, price labels, cycles and per-plan allowances. Configure subscription webhooks at /api/v1/billing/webhook with a separate secret. Test activation, charged, pending, paused, resumed, halted, cancelled and completed events, including duplicates. Never enter live credentials.

## Smoke and monitoring

Run the full local checks and isolated transaction suite. Confirm /api/v1/health and /api/v1/ready return 200 through the ingress. Verify an unauthenticated /api/v1/account/export returns 401. Open /dashboard/ideas directly and check sign-in routing. Test email verification, login, refresh rotation, logout and password reset with a dedicated account.

Import a video with at least five useful comments and add a transcript. Analyze twice and compare usage and source excerpts. Generate ideas, save one, generate and reload a draft, edit it, restore a revision, request feedback and ask a question in chat. Confirm a second account cannot read the first account’s resource IDs. Verify export and deletion only on disposable fixtures. Check revoked OAuth access and quota failures.

Collect JSON HTTP logs, queue age, retries, failed jobs, Redis eviction counts, error rates, readiness failures, database capacity and provider costs. Configure alerts to the designated on-call owner and exercise notification delivery before beta. Never collect bodies, URL parameters, authorization headers or cookies.

## Restore and rollback

Enable encrypted managed database snapshots with owner-approved retention, recovery objectives and access controls. Restore a snapshot into an isolated network with outbound mail, payments and provider calls disabled. Validate indexes, counts, source ownership and a representative draft. Apply the deletion ledger before switching traffic. Reconcile queued work with Mongo state before resuming workers. Record recovery time and verify data loss against the approved objectives. A disposable synthetic dump and restore only checks tooling.

For rollback, suspend ingress and drain active workers. Restore the prior image pair by digest and verify readiness and sign-in before routing traffic. Review schema compatibility and partial indexes first. If a restore is needed, preserve the current database, validate a separate restored copy and obtain approval before switching. Rotate exposed credentials and review queued operations before reopening.
