# CreatorPilot — Complete Project Specification

One file with the product (PRD), software (SRD) and technical (TRD) requirements and the instructions for the coding agent.

## 0. Instructions for the agent

Your job is to finish the entire project described here, in this repository.

1. Read CLAUDE.md, this whole file and the existing code before writing anything. The code is the source of truth.
2. Work on a new branch, not main.
3. Audit first: list what already exists and what is missing. Do not rebuild finished features. If audience insights (INS) is not in the code, build it too.
4. Make a task list, then build every missing requirement in this order: pending fixes, insights, ideas, style profile and scripts, editor and chat, settings and usage limits, billing (test mode), hardening, deployment preparation, Google sign-in.
5. Continue from one module to the next without waiting for approval.
6. After each module: run server `npm test`, typecheck and build, client typecheck and build, and `git diff --check`. Fix failures without weakening tests. Update CLAUDE.md. Commit locally. Do not push.
7. Follow the existing structure, naming and UI style. Do not refactor unrelated code.
8. Never read, print, modify or commit .env files. Add variable names to .env.example only.
9. Do not invent API behaviour; check current official documentation.
10. Stop and ask before: live payments, deploying, deleting real data, spending money, or any change that cannot be undone.
11. For open decisions (prices, quotas, hosting, domain, email provider, legal wording) use configuration with clearly marked placeholders, keep building, and list them at the end.
12. If a key or account is missing, build and test with mocks and record what still needs a real check. Never claim something works if you did not run it.
13. Finish with: what was built, what was verified, what was not, and simple manual test steps.

## Part A — Product requirements (PRD)

### 1. Product
CreatorPilot is an AI assistant for YouTube creators. It reads a creator's channel, video comments and transcripts, shows what the audience keeps asking, turns that into evidence-backed video ideas and script drafts, and answers questions about the audience.

**Promise:** every suggestion can be traced to real comments or videos. Unsupported ideas are labelled.

### 2. Users
| User | Need |
|---|---|
| Solo creator (primary) | Decide what to make next without reading hundreds of comments |
| Small creator team (later, not in v1) | Shared research |

### 3. Main journey
Register → connect channel → open a video → import comments → add or import transcript → analyze → see questions and topics → generate ideas → pick one → generate and edit script → ask follow-up questions in chat.

### 4. Features and status
| # | Feature | Priority | Status |
|---|---|---|---|
| F1 | Email register, verify, login, forgot/reset password | Must | Done (real email delivery pending) |
| F2 | Premium editorial homepage and dashboard | Must | Done (small fixes pending) |
| F3 | Public channel and latest videos | Must | Done |
| F4 | Comment import (background job) | Must | Done |
| F5 | Transcript paste, upload, own-channel caption import | Must | Done |
| F6 | Audience insights: recurring questions and topics | Must | Built; manual verification pending |
| F7 | Unanswered questions and ranked video ideas | Must | To build |
| F8 | Creator style profile and script generation | Must | To build |
| F9 | Script editor, revisions, audience research chat | Must | To build |
| F10 | Settings, data export/deletion, usage limits | Must | To build |
| F11 | Testing and hardening | Must | To build |
| F12 | Monthly/yearly subscription, Razorpay test mode | Should | To build |
| F13 | Production deployment and private beta | Must | To build |
| F14 | Google sign-in | Should | Build last |

### 5. Out of scope for v1
Video editing, thumbnail generation, mobile apps, channel analytics over time, team accounts, live payments.

### 6. Success measures (proposed; owner to confirm)
- A new user reaches first insights in under 10 minutes.
- 100% of shown insights and ideas have viewable sources or an "inference/hypothesis" label.
- No user can see another user's data.
- AI cost per active user is measured before any pricing is set.

### 7. Principles
1. Automatic where the platform allows; manual fallback everywhere.
2. Never invent evidence, numbers or features.
3. Simple, calm, editorial UI. Every screen has loading, empty, error and success states.
4. Low cost: cache, cap and reuse.

### 8. Constraints and risks
- YouTube captions can be downloaded only for the channel owner who has authorised the app.
- YouTube data has quota limits and storage/freshness rules; check current API policy before launch.
- The Gemini free tier may use submitted data to improve Google products. Use a paid tier before real users.
- A public YouTube OAuth app needs Google verification; until then only listed test users can connect.

### 9. Open decisions (use placeholders, see section 0; do not guess values)
Plan prices and quotas · hosting provider · domain · email provider · privacy policy and retention wording · beta users.


## Part B — Software requirements (SRD)

"Shall" = mandatory. A requirement is done only when its acceptance check passes.

### 1. Rules for all features
- G1 Every user-owned read and write shall be scoped by the authenticated user ID. Another user's resource returns 404.
- G2 All input shall be validated on the server.
- G3 Errors shall use the common envelope and never expose secrets, tokens or stack traces.
- G4 Work longer than a few seconds shall run as a background job with status, progress, retry and a safe failure message.
- G5 Expensive actions shall be rate limited on the server.
- G6 YouTube data older than 30 days shall be hidden until refreshed, including anything derived from it.
- G7 Comments, transcripts and titles are untrusted data and shall never be treated as instructions by AI.

### 2. Done (keep working; do not rewrite)
| ID | Requirement |
|---|---|
| AUTH | Register, email verify, resend, login, refresh, logout, me, forgot, reset |
| CH | Connect by channel URL, refresh with cooldown, disconnect, latest 50 videos, search/sort/paginate |
| COM | Import up to 500 comment threads in background; list, search, sort; disabled/unavailable handled |
| TR | Paste or upload TXT/SRT up to 200,000 characters; replace; delete; import own captions via YouTube OAuth |
| INS | Analyze at least 5 useful comments; max 150; recurring questions/topics with counts and sources; cache; Insights page |

Pending on done items: real SMTP email; duplicate Settings message; top bar transparency; comment loading skeleton; mobile and error-case testing; the video page polls comment status every 2 s while the Comments tab is open, which can exhaust the 120 requests / 15 min channel limit (poll only while an import is running).

INS acceptance (still to run by hand): with a real key and a video with comments, themes appear with correct source comments; a second click without new data makes no AI call.

### 3. Unanswered questions and ideas
- IDEA-1 From stored insights, the system shall list questions not answered in imported transcripts, worded "not found in your collected content", never "never answered".
- IDEA-2 A question is checked only against transcripts that exist; show how many videos had one (coverage).
- IDEA-3 Generate up to 10 ranked ideas, each with title, audience need, angle, supporting insight/comment/video IDs, and coverage note.
- IDEA-4 IDs not present in the input shall be rejected. An idea without valid evidence is labelled "Hypothesis".
- IDEA-5 Ranking uses counts computed in code, not by the model.
- IDEA-6 User can save or dismiss ideas. Regeneration with unchanged data returns the cached result.
- UI: Ideas page (enable the sidebar item) with evidence panel and links to videos.
- Accept: every idea has a viewable source or the Hypothesis label.

### 4. Style profile and scripts
- STY-1 Build a style profile from transcripts the user selects or text they paste: tone, language mix, pacing, hook style, typical structure, phrases.
- STY-2 User can view, edit and delete the profile. Generation works with a default profile if none exists.
- SCR-1 Generate a script from a saved idea: title, hook, outline, sections, closing. User picks length (short/medium/long) with a hard output cap.
- SCR-2 Store the idea ID and evidence IDs with the script. No invented facts, quotes or statistics; mark items the creator must verify.
- SCR-3 Save, reopen, delete and regenerate.
- Accept: generate, save, reload the page and reopen.

### 5. Editor, feedback, chat
- ED-1 Editor with explicit save (autosave optional), unsaved-change warning and the last 20 revisions with restore.
- ED-2 Structured feedback: hook, clarity, structure, length, each with a suggestion. Never overwrites text without a click.
- CHAT-1 Answer from the user's own comments, transcripts and insights only.
- CHAT-2 Every answer lists sources; say "not enough evidence in your data" when so.
- CHAT-3 Bounded history and context; per-user message limit; chat history deletable.
- Accept: a second user can never retrieve the first user's content.

### 6. Settings, privacy, cost
- SET-1 Change name and password; manage channel and YouTube authorization.
- SET-2 Export all own data as JSON (no password hashes or tokens).
- SET-3 Delete account after password confirmation: all collections, queued jobs and YouTube grant revocation; show status.
- USE-1 Record each AI call (user, feature, model, input/output tokens, success) and imports.
- USE-2 Enforce per-user daily and monthly limits before calling a provider; show usage in Settings.
- Accept: deletion leaves no user-owned documents; limits hold when the API is called directly.

### 7. Hardening
Integration tests for every journey; tests for expired token, revoked consent, quota, no comments, no transcript, AI failure, retries, concurrency; authorization review of every route; index review; dependency audit; mobile and keyboard pass.

### 8. Billing (test mode only)
- BILL-1 Plans (monthly, yearly) come from configuration; prices and quotas are owner decisions.
- BILL-2 Create subscription on the server; verify checkout signature and webhook signature on the raw body.
- BILL-3 Webhooks are idempotent; handle success, failure, cancel, renewal, halted.
- BILL-4 Entitlements enforced in backend middleware. A frontend success message grants nothing.
- Accept: test payment updates the database; duplicate webhook changes nothing. No live keys.

### 9. Deployment
Deploy client, API, database, Redis and worker with separate secrets; HTTPS; production CORS, cookies and OAuth redirect; real email; structured logs, health checks, alerts, backups with a tested restore, rollback steps; privacy policy and terms pages; smoke test; small private beta.

### 10. Google sign-in (build last)
- Sign in with Google for CreatorPilot identity, separate from the YouTube caption grant. Verify the ID token on the server, link to an existing account only by verified email, and issue the same session as email login.
- Accept: email login still works; no duplicate account for the same verified email.

### 11. Non-functional requirements
| Area | Requirement |
|---|---|
| Speed | Normal API reads under 500 ms on local data; long work returns a job ID |
| Security | bcrypt passwords, httpOnly refresh cookie, encrypted OAuth tokens, rate limits, allowlisted CORS |
| Reliability | Retries with backoff, idempotent jobs, no stuck "running" state |
| Accessibility | Keyboard usable, visible focus, labelled controls |
| Cost | Cache by source hash, bounded prompts and outputs, model set by environment |


## Part C — Technical requirements (TRD)

The existing code is the source of truth.

### 1. Stack (do not replace)
Node 22, TypeScript strict, ESM. Server: Express 5, Mongoose 9, BullMQ + ioredis, express-validator, express-rate-limit, Helmet, JWT, bcryptjs, Nodemailer. Client: React 19, Vite 6, React Router 7, Tailwind 3 plus dashboard.css, Redux Toolkit / RTK Query. MongoDB Atlas. Docker Compose: client 5173, server 5000, redis. AI: Gemini REST API through fetch.

No Next.js, no new framework or AI SDK, no new dependency without a stated reason.

### 2. Architecture
Modular monolith. `React → REST /api/v1 → route → middleware/validators → controller → DAO → model`. External APIs live in `services/`. Workers run inside the API process (BullMQ over Redis).

### 3. Code conventions
- Server imports end in `.js`.
- Controllers are factories with injected dependencies: `createXController({ dao, ... })`.
- Only `dao/` imports Mongoose models.
- Use `asyncHandler`, `AppError(status, message)`, `apiResponse({ message, data })`.
- External services accept `fetchImpl` for tests; keys go in headers, never URLs or logs.
- One BullMQ queue per job family; job IDs contain no `:`.
- Optional unique fields use partial indexes, not sparse compound indexes.
- Client API calls go through RTK Query with user-scoped tags.

### 4. Data model
Existing: User, Channel, Video (with transcript), Comment, CommentImport, YouTubeOAuthCredential, VideoInsight.

To add (every one has `userId` and an index starting with it):
| Model | Key fields | Index |
|---|---|---|
| Idea | title, need, angle, evidence[{type,id}], hypothesis, rank, state, sourceHash | {userId, createdAt} |
| StyleProfile | fields from STY-1, sourceVideoIds | unique {userId} |
| Script | ideaId, title, content, evidence, status | {userId, updatedAt} |
| ScriptRevision | scriptId, content | {userId, scriptId, createdAt} |
| ChatThread / ChatMessage | role, text, sources | {userId, threadId, createdAt} |
| UsageEvent | feature, model, tokensIn, tokensOut, ok | {userId, createdAt} |
| Subscription | plan, providerId, status, currentPeriodEnd | unique {userId} |
| WebhookEvent | providerEventId, processedAt | unique {providerEventId} |

Every new model must be added to channel disconnect (if channel-derived) and account deletion.

### 5. API
Base `/api/v1`. Envelope on success and failure as in the current code.
Existing: `/health`, `/auth/*`, `/channel/*` (channel, videos, comments, jobs, transcript, captions, youtube/oauth, insights). See CLAUDE.md.

Planned:
| Method and path | Purpose |
|---|---|
| GET /ideas · POST /ideas/generate · PATCH /ideas/:id | ideas |
| GET/PUT/DELETE /style-profile · POST /style-profile/generate | style |
| GET/POST /scripts · GET/PATCH/DELETE /scripts/:id | scripts |
| GET /scripts/:id/revisions · POST /scripts/:id/feedback | revisions, feedback |
| GET/POST /chat/threads · POST /chat/threads/:id/messages · DELETE /chat/threads/:id | chat |
| GET /account/usage · GET /account/export · DELETE /account | account |
| POST /billing/subscriptions · POST /billing/verify · POST /billing/webhook | billing |

### 6. AI layer
- Follow `services/gemini.service.ts`: system instruction separate from data, data sent as one JSON string, `responseMimeType` + `responseJsonSchema`, output validated in code, unknown IDs rejected.
- Send short alias IDs; never send author names, emails or tokens.
- Env: `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-3.1-flash-lite`). A stronger model for ideas/scripts may be added as a separate optional variable. Check current Google docs for model names before changing.
- Cache key: prompt version + model + source data hash.
- Chat retrieval v1: MongoDB text search plus stored insights. Add embeddings only if tests show this is not enough.
- Log usage tokens from the provider response; never log prompt contents.

### 7. Security
Access token in memory, rotating refresh token in httpOnly cookie; AES-256-GCM for OAuth refresh tokens; signed OAuth state. Webhook route reads the raw body before JSON parsing. Never read, print or commit `.env`. Add new variable names only to `.env.example`.

### 8. Testing and quality gates
Server: `npm test` (node:test against `dist`, mocked DAOs and providers, real Redis for queue tests), `npm run typecheck`, `npm run build`. Client: `npm run typecheck`, `npm run build`. Always: `git diff --check`. No live provider calls in tests. Every feature needs a user-isolation test.

### 9. Deployment (provider is an open decision)
Production Docker images (current Dockerfiles run dev servers and must get production stages), managed MongoDB and Redis, HTTPS, environment secrets, `CLIENT_URL` and OAuth redirect set to production, cookie settings reviewed for the final domains, health checks, backups, rollback by previous image.
