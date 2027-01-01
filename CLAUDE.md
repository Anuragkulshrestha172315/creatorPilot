# CreatorPilot Development Context

This file is the maintained project history and current-state reference.

## Maintenance rules

- Read this file before starting each new task.
- After a task is implemented and verified, update the history, current state, and any affected architecture or API notes.
- Mark work complete only after implementation and relevant verification.
- Never add secrets, passwords, API keys, or `.env` contents here.
- Keep entries concise and distinguish implemented work from pending verification.

## Current state

The working branch is `feature/creator-workspace`. The user pivoted to a public channel-first studio after requesting a recoverable GitHub copy. The pre-pivot commit `13c4a70` is verified on GitHub at `origin/backup/studio-13c4a70`. Keep it unchanged. To inspect it separately, run `git fetch origin backup/studio-13c4a70` and `git worktree add --detach ../creatorpilot-recovery FETCH_HEAD`. The prior [specification](CreatorPilot_Complete_Spec.md) records the original scope. The video-first studio replaces the earlier workspace. Old dashboard paths fall back to Discover. Older history below describes retired screens.

### Signed-in Studio

- Discover owns shuffled video browsing. Signed-in users can select Analyze in Studio on a feed card or video page to open `/studio?watch=<videoId>`.
- `/studio` opens Recent projects with drafts, connected channel analyses, recent public reviews and saved ideas. From audience opens `/studio?source=primary`. Saved ideas (`?section=ideas&idea=<id>`) opens supporting comments and the existing script brief. My scripts (`?section=scripts`) searches private draft titles.

- From audience supports a primary connected channel and public research without changing the connection. Search by channel name or handle, paste a YouTube channel, watch, Shorts, live or share link, or use the saved channel switcher. My subscriptions reuses the in-memory My YouTube grant. Saved items link back to Studio.
- `/studio?channel=<channelId>` browses paginated public uploads. `/studio?watch=<videoId>` loads public comments and can analyze one batch of up to 100 at a time. Studio saves evidence-backed ideas per account and video. This path needs no connected channel and never replaces primary imports.

- `/studio?section=topic` offers Generate with AI and Write my own without a connected channel. Both open the saved draft in the existing editor. My scripts shares the signed-in account's searchable Scripts library.

- Select the primary channel option in Studio. Connect one public YouTube channel by handle or link, then search or sort up to 50 recent uploads. The separate My YouTube permission grant is optional for this flow.
- `/studio?video=<id>` loads the selected upload, comment import and analysis status. Studio polls active jobs, shows supporting excerpts, and offers refresh or re-import for expired data. Analysis needs five distinct usable comments. Generated ideas are ranked from that video's insights.
- Save an idea to use a brief with account defaults or customize it. Generation opens the existing editor at `/scripts/:id`. The Teleprompter button reads the current editor text. Return to the same upload to see saved ideas and open existing drafts.
- Discover and uploads use frameless 4/2/1 video grids with a single violet accent on neutral light and dark surfaces.

### Account settings

The signed-in `/profile` page groups profile, script defaults, personalization, recording, usage and YouTube, and security and privacy. Use `?section=writing` to open script defaults. The studio loads preferences by account before showing personalized forms. Saved writing defaults seed new scripts, workshops and follow-ups. Creators can override them per draft. Theme and interface language stay on this device.

### Discover and the script workshop

- Discover rotates three of eight original script starters. New ideas excludes the current set. Opening /ideas/:slug allows public editing and copying. Signing in resumes the settings, text and message. The conversation lives on the page and each successful rewrite saves a separate private script and production kit.
- The script workshop supports English, Hindi and Hinglish interface copy; the eight starter scripts have Hindi and Hinglish versions. The language preference is stored locally.
- For signed-in users, the subscription section sits after the first eight public videos and before subsequent scroll batches. It requires the existing in-memory My YouTube grant. The browser reads six subscribed channels per group and up to five uploads each. Rankings filter to public videos and available lifetime counts. Users can select a channel, change metric, compare against median views and expand their own analytics. No new Google scopes.

### Appearance and motion

- ScrollMotion.tsx loads Lenis on demand for wheel input, the subscriptions jump and back to top. Touch scrolling, nested editors, dialogs and the teleprompter stay native. Navigation resets momentum. Reduced motion disables Lenis and reveals, including when the device setting changes mid-session.
- IntersectionObserver triggers one-time section, card and chart entrances in motion.css. MutationObserver registers incoming batches and unregisters removed items. The page remains readable without observers or if the optional Lenis chunk fails.

- The header switch on studio and auth screens changes the shared light and dark palette. The same-origin public/theme.js runs before paint, taking the saved creatorpilot.theme value or initial device preference. Keep it in the Docker build context.
- Theme.tsx uses a circular View Transition mask originating at the switch. Unsupported browsers and reduced motion use an immediate theme change. Smooth navigation, back to top, skeleton pulse, and image fades respect reduced motion. Teleprompter timing stays independent.
- Skeleton.tsx renders placeholders for initial and incremental requests. CoverImage maintains aspect ratio and clears the pulse on image load or error. No API changes.

### Creator briefs and production kits

- The Scripts page and video follow-up composer share format outlines, target duration, language, tone, audience and call to action. Guest selections survive sign-in. Scripts offers editable sample topics.
- New explorer drafts keep spoken text separate from the copyable production kit. Kit notes reflect the original generation and remain unchanged after edits. Legacy drafts still open. The editor can create a separate Short from saved text and shows estimated reading time at 140 words per minute.

### Automatic loading on scroll

- Discover and search, latest and top uploads, Saved, comments, subscriptions and public subscribers append records near the end of the list. LoadMore uses IntersectionObserver and keeps a keyboard fallback. Errors preserve existing items, duplicate IDs are removed, and repeated page tokens stop loading.
- Discovery and keyword searches still return arrays in data with a top-level next token. GET /api/v1/explore/videos and /channels accept page. Sorting is per incoming batch to keep prior cards in place. The upload chart covers loaded videos.
- Script requests may supply pages aligned with ids. The server rechecks each selected comment on its original page and supports the older single page parameter. AI reviews remain scoped to one chosen batch.
- Verified 77 tests and both builds. Live Chrome checks passed for discovery beyond 50 videos, channels, 100 uploads and switching to Top videos. Mobile fixtures covered recovery, duplicate IDs, repeated tokens, mixed-page comments, Saved and both private lists.

### Studio comparisons, recording and Render preparation

- GET /api/v1/explore/videos?q= supports rate-limited video keyword search with batched video details. The default feed remains shuffled. Added duration filtering, comment sorting, up to three videos in a session comparison, improved mobile controls and separate profile and channel avatar styling.
- Added draft search, estimated reading time, clipboard and text export, and a teleprompter with speed, font and mirror controls. Chrome checks used live public search plus synthetic account and writing data.
- Root Dockerfile serves the built client and API on one origin with SERVE_STUDIO. The separate Dockerfiles still support the local stack. render.yaml targets render-studio with manual deploys. Blueprint schema validated locally. No hosted deployment verified. Render account access, dedicated secrets, the hosted Google origin and real provider checks remain outstanding.

### 2026-12-31 · Account storage recovery

- Google account selection was followed by 30-second MongoServerSelectionError failures. Atlas reported the current IP missing. Added only the approved current /32 without expiration to the existing project. The original replica set reported a writable primary and /api/v1/ready returned 200 for both MongoDB and Redis. If the public IP changes, check Atlas network access and review stale entries.
- GoogleLogin now shows progress and ignores duplicate submissions. Password and Google sign-in return a prompt 503 on a disconnected database. The error handler sanitizes database network failures. Verified 75 tests, both builds, and simulated callback, retry and redirect in Chrome.

### 2026-12-31 · Local Google OAuth origins fixed

- The active Google Cloud web client had no JavaScript origins. Added http://localhost:5174 and http://localhost, confirmed both persisted, and preserved the existing caption redirect.
- Verified in clean Chrome that /gsi/button changed from 403 to 200 and the real popup displayed Google sign-in for CreatorPilot. No account was selected. Credential exchange and the resulting session still need a live user check. Use port 5174. Register any other origin, including the hosted HTTPS URL, separately.

### 2026-12-31 · Video discovery and private accounts

- Removed dashboard routes, preview fixtures, unused API bindings and legacy UI. Reused the editor and account controls in the studio. Guests see Discover and Scripts. Private routes preserve the owner report context through the route guard.
- Discover shuffles batches of up to 50 regional popular videos and supports newest and most viewed sorting. The Channels tab shares the server cache. Signed-in users can save videos and channels from their detail pages. /saved loads six live records at a time and supports filtering and removal.
- GET and PATCH /api/v1/account read and update private display name, niche and bio. PATCH /api/v1/account/saved accepts id and save, with atomic deduplication and a 100-item cap. Export and erasure include these fields.
- Verified 74 tests, type checks, builds, isolated production containers with password login, profile edits, bookmark round trips, export and deletion, isolated Mongo persistence and concurrency, live public feed and mobile guest navigation. Simulated login covered profile editing, saving and removing a channel, sign-out, private routes, owner reports and draft jobs.

### Channel explorer

- Discover at / uses a shuffled pool from YouTube mostPopular (IN by default), search by name, handles and links. /channel/:id provides public counts, observations for the past 30 days, paginated uploads, most-viewed search and upload charts. /video/:id displays the player, metadata, public totals and comment analysis. Request detection uses wording and can miss languages or misclassify comments. Visitors can select up to eight comments across batches.
- /mine uses a separate user-initiated Google read-only grant for owned channels, subscriptions, visible subscribers and authorized daily reports. Report access stays in React memory within the explorer. The public client ID uses GOOGLE_SIGN_IN_CLIENT_ID with GOOGLE_CLIENT_ID fallback. Configure the authorized JavaScript origin, YouTube Data API, YouTube Analytics API and test users. Never store or log report access tokens.
- /scripts handles original topics and /scripts/:id reuses the editor. Authenticated users can run AI reviews on a page of up to 100 comments plus title and description, or draft a follow-up directly from server-validated comment IDs. No footage analysis. Editing, style, revisions and feedback remain in Scripts.
- Public API under /api/v1/explore includes GET /videos, /channels?q=, /channels/:id, /channels/:id/videos, /videos/:id and /videos/:id/comments. List endpoints support YouTube page tokens. POST /videos/:id/review and POST /scripts require authentication and use writing jobs. Public API responses have a bounded 10-minute server cache. Private reports go directly to Google from the browser.
- The separate creatorPilott stack on 5173 was stopped. Use the studio Compose command in README.md at http://localhost:5174 with Redis on 6380.
- Verified live discovery, handle lookup, uploads pagination, top videos, public video details and comments, Google iframe creation, desktop and mobile layout. Mocked account, subscription and analytics responses covered the private views. Mocked writing outputs covered both script paths, citations, isolation and persistence. Real Google consent, paid Gemini calls and deployment remain unverified. See RELEASE.md for launch dependencies.

## Earlier implementation history

### Completed

- Server and client setup, scripts, strict TypeScript configuration, and lockfiles.
- MongoDB connection and CommentImport index migration are awaited before the API starts listening.
- `GET /api/v1/health`, common success/error response formats, and 404/error middleware.
- Client home page, React Router, Tailwind, API client, and configurable Vite `/api` proxy.
- Phase A email/password authentication: email verification, login, refresh rotation, logout, profile, forgot-password, and reset-password routes; no registration session is issued before verification.
- Auth persistence uses SHA-256 token hashes and single-use email tokens; passwords are bcryptjs-hashed only when set or changed. Access tokens stay in client memory; refresh tokens use a secure HttpOnly cookie.
- Backend security middleware: Helmet, allowlisted credentialed CORS, body-size limit, independent per-route auth rate limits, cookie parsing, and token-free Morgan request logs.
- Frontend auth: Redux Toolkit/RTK Query, single-flight refresh-on-load under React StrictMode, mutex-protected refresh retry, transient-refresh retry UI, guest/protected routes, and responsive branded forms.
- Day 3 dashboard UI: protected responsive overview, video list with search/sort, video details, account/channel settings and profile analytics, avatar account menu, disabled upcoming navigation, and a development-only sample preview. The Profile page validates YouTube channel link formats locally; preview analytics use sample data only. No YouTube API or OAuth integration is included.
- Day 4 public YouTube data: protected, user-scoped channel and video routes; strict channel-link parsing; server-only optional API key; latest 50 uploaded videos; normalized public counts/durations; per-user refresh limits and atomic cooldown; transactional upserts preserve prior data on fetch failure; data older than 30 days is hidden pending refresh. Client screens use RTK Query through `useChannelData`, show public-data freshness, and support connect, refresh, disconnect, pagination, search, and sorting. YouTube OAuth remains separate from public-data access and sign-in.
- Day 5 comments and player: protected user-scoped import/status/list routes for stored comments, latest 500 threads per video, atomic per-video import locks and cooldowns, unique upserts and transactional replacement. Failed imports preserve previous comments; disconnect and video removal cascade-delete comment data; comments older than 30 days are hidden. The detail page uses a responsive `youtube-nocookie.com` player, accessible Comments/Transcript/Topics tabs, debounced stored-comment search, sorting, and pagination.
- Day 6 transcript input: one manual transcript per user/video is embedded on the user-scoped video record with a `source` field and update time. Protected read/save/delete routes validate text and format, normalize SRT cues and timestamp-only lines, and use a transcript-specific request limit and route-only larger JSON body limit. Transcript-bearing videos remain stored when they leave the latest 50 and are omitted from the latest-video listing; channel disconnect deletes them with the video records. The detail Transcript tab supports paste and UTF-8 `.txt`/`.srt` upload, replace/delete confirmations, character count, updated time, and explicit needed/loading/success/error states. The video list shows a matching “Transcript needed” badge.
- Day 6B own-channel caption import: separate protected YouTube authorization-code flow using only the `youtube.force-ssl` scope, signed five-minute state tied to the CreatorPilot user, and server-side channel ownership verification. Refresh tokens are AES-256-GCM encrypted in a user-scoped credential collection; access tokens remain transient and are never sent to the client. Transcript-tab imports are on demand, prefer a non-ASR track, clean SRT and save with `source: 'youtube'`; manual paste/upload remains available. OAuth and channel disconnect attempt token revocation and delete local credentials. All Google OAuth settings are optional.
- Day 7 background processing: comment imports use BullMQ and the existing Redis service, return HTTP 202 plus a user-scoped job ID, and continue in a worker. The server declares ioredis as a runtime dependency; queue and worker both use the configured Redis URL, with `maxRetriesPerRequest: null` on the worker. Job IDs avoid BullMQ's reserved colon delimiter. Enqueue errors log their underlying cause once, failed enqueues do not start a cooldown, and duplicate import errors are rendered only once. Successful worker completion persists `completed` with 100% progress. Per-user/video locks are isolated; expired or legacy active lock/job records are recovered on status reads and new import attempts. Redis-backed tests use real BullMQ queue/worker connections and isolated test queues. Job state and progress persist through Redis/Mongo state and survive page refresh. Worker retries use exponential backoff and a timeout; quota, permission, disabled-comments, unavailable-video, and disconnect failures are terminal where appropriate. Duplicate active imports are locked out, comments remain idempotent through unique upserts/replacement, disconnected channels invalidate running jobs, and finished jobs are removed automatically.
- Day 8 audience insights: Gemini analysis uses the existing BullMQ queue and Redis worker system, with per-user/per-video request limits and progress/status persistence. The pipeline cleans and deduplicates 5 to 150 usable comments, removes empty/spam-like entries, treats comments and transcripts as untrusted data, omits author names, and optionally uses a capped transcript to mark answers already present in the video. Gemini returns structured JSON; the server rejects unknown supporting comment IDs and computes item counts itself. Unsupported conclusions are labeled as inference. Results are cached per a source version derived from cleaned comments and transcript content, and are invalidated when comments or transcripts change or the channel/video is removed. Missing comments, too few comments, missing Gemini configuration, quota/rate limits, invalid responses, Redis failures, and user isolation are handled safely.
- Database-free server tests cover token helpers, password hashing, request validation, auth rate-limit separation, YouTube channel/comments behavior, background duplicate/retry/disconnect/user-isolation behavior, transcript validation/cleanup and lifecycle, and mocked Google OAuth state, ownership, errors, disconnect, and user isolation.
- Development Dockerfiles and Compose services for client, server, and Redis. MongoDB remains external (Atlas).
- Root README, ignore rules, and GitHub Actions typecheck/build workflow.
- Mongoose was moved to the 9.x line after the 8.x MongoDB driver dependency reported critical audit findings. The current server production dependency audit reports zero vulnerabilities.
- Local `server/.env` was created with private Atlas configuration; its values are intentionally not recorded here.
- Runtime smoke test: the API on port `5000` returned HTTP 200 from `/api/v1/health` with the database reported as connected.

### Verification status

Verified on 2026-12-25:

- Server: `npm run typecheck`, `npm test` (7 database-free tests), and `npm run build` passed; dependency install audit reported zero vulnerabilities.
- Client: `npm run typecheck` and `npm run build` passed.

Docker verification:

- Docker setup verified: Engine running; Docker CLI and Compose installed; `docker compose config` passed.
- Docker build and startup verified.
- All 3 containers verified running with `docker compose ps`.
- API health check verified.

Verified on 2026-12-26:

- Client: `npm run typecheck` and `npm run build` passed; production output excludes sample data and preview labels.
- Client Profile page: `npm run typecheck` and `npm run build` passed.
- Server: `npm test` passed (7 tests).
- `git diff --check` passed.

Day 4 verification:

- Server: `npm test` passed (14 tests), `npm run typecheck`, and `npm run build`.
- Client: `npm run typecheck` and `npm run build`; production output excludes sample fixtures and preview labels.
- `git diff --check` passed.

Day 5 verification:

- Server: `npm test` passed (18 tests), `npm run typecheck`, and `npm run build`.
- Client: `npm run typecheck` and `npm run build`.
- `git diff --check` passed.

Day 6 verification (2026-12-28):

- Server: `npm test` passed (24 tests), `npm run typecheck`, and `npm run build`.
- Client: `npm run typecheck` and `npm run build`.
- `git diff --check` passed.

Day 6B verification (2026-12-28):

- Server: `npm test` passed (37 tests), `npm run typecheck`, and `npm run build`.
- Client: `npm run typecheck` and `npm run build`.
- `git diff --check` passed.

Day 7 verification (2026-12-28):

- Server: `npm test` passed (40 tests), `npm run typecheck`, and `npm run build`.
- Client: `npm run typecheck` and `npm run build`.
- `git diff --check` passed.

Redis driver fix verification (2026-12-29):

- Server: Redis-backed `npm test` passed (41 tests), `npm run typecheck`, and `npm run build`.
- `git diff --check` passed.

Comment import enqueue fix verification (2026-12-29):

- Reproduced against Compose Redis from the server container: BullMQ rejected the colon-delimited custom job ID with `Custom Id cannot contain :`; the Compose Redis URL connected successfully.
- Server: Redis-backed `npm test` passed (43 tests) and `npm run build`.
- Client: `npm run build` passed.

Stale comment lock fix verification (2026-12-29):

- Server: Redis-backed `npm test` passed (47 tests) and `npm run build`.
- Client: `npm run build` passed.

Comment import index fix verification (2026-12-29):

- Server: `npm test` passed (51 tests) and `npm run build`.

### Completed and tested (2026-12-29)

- Day 6 transcript input.
- Day 6B: YouTube OAuth connect and caption import on own channel.
- Day 7: background comment import.

### Completed and tested (2026-12-30)

- Day 8: audience insights pipeline, Gemini service, cached BullMQ analysis jobs, Topics UI, and the Insights page.

Day 8 verification:

- Server: Redis-backed `npm test` passed (56 tests), `npm run typecheck`, and `npm run build`.
- Client: `npm run typecheck` and `npm run build`.
- `git diff --check` passed.

### Remaining release gates

- Verify SMTP delivery, Google sign-in, real YouTube captions, Gemini source accuracy and cache usage with approved test accounts. Verify both Razorpay test plans with signed callbacks.
- Obtain owner decisions on limits, prices, hosting, domain, email, policy text, retention and beta participants. Configure alerts, ingress, managed backups, restoration drills and provider approvals.
- Check browser Back navigation with unsaved edits, long-running requests, realistic volume and accessibility across more browsers. Coverage relies on transcript flags and literal matches. Chat validates source identifiers and still needs human review of answer quality.
- Launch, live payments and real account deletion remain outside this local verification.

## Tech stack

- Node.js `>=22`, npm, TypeScript, ESM.
- Server: Express 5, Mongoose 9, BullMQ with ioredis, dotenv, bcryptjs, jsonwebtoken, express-validator, Nodemailer, Helmet, CORS, cookie-parser, express-rate-limit, Morgan, tsx.
- Client: React 19, Vite 6, React Router 7, Tailwind CSS 3, Redux Toolkit, RTK Query, React Redux, async-mutex.
- Local development containers: `node:22-alpine` client/server and `redis:7-alpine`.
- MongoDB is hosted externally (Atlas); there is no MongoDB Compose service.

## Original folder structure

```text
.
├── .github/workflows/ci.yml
├── .gitignore
├── CLAUDE.md
├── README.md
├── docker-compose.yml
├── client/
│   ├── Dockerfile
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── index.css
│       ├── pages/Home.tsx
│       ├── pages/{auth pages,DashboardPage,VideosPage,VideoDetailPage,InsightsPage,SettingsPage,ProfilePage}.tsx
│       ├── components/{Brand,auth/*,dashboard/*}.tsx
│       ├── hooks/{useChannelData.tsx,sampleChannelData.ts}
│       ├── features/auth/authSlice.ts
│       ├── services/{apiClient,authApi,channelApi}.ts
│       ├── store/{store,hooks}.ts
│       ├── types/{auth,youtube}.ts
│       └── utils/{apiErrors,transcript}.ts
└── server/
    ├── Dockerfile
    ├── .env.example
    ├── package.json
    ├── tsconfig.json
    ├── tests/{auth,channel,comments,insights,transcripts,youtubeOAuth}.test.mjs
    └── src/
        ├── app.ts
        ├── server.ts
        ├── config/{env,db}.ts
        ├── routes/{index.routes,auth.routes,channel.routes}.ts
        ├── controller/{health,auth,channel,comments,insights,transcripts,youtubeOAuth}.controller.ts
        ├── dao/{user,channel,comment,insight}.dao.ts
        ├── models/{User,Channel,Video,Comment,CommentImport,Insight,YouTubeOAuthCredential}.ts
        ├── middleware/{auth*,channelAccess,channelValidators,error,notFound,validateRequest}.ts
        ├── services/{email,youtube,youtubeOAuth,gemini,backgroundJobs}.service.ts
        ├── types/{auth.types,channel.types,comment.types,express}.*
        └── utils/{AppError,apiResponse,asyncHandler,authTokens,password,refreshTokenState,transcript,youtubeOAuthTokens}.ts
```

Both `package-lock.json` files and the remaining project configuration files are present in their respective app directories.

## Architecture and decisions

- The server loads and validates environment configuration, connects to MongoDB, and only then calls `app.listen`.
- Express mounts the API router at `/api/v1`, followed by not-found and error middleware. Relative server imports use `.js` extensions for NodeNext ESM.
- Auth routes run express-validator and independent rate-limit middleware before controllers; login, registration, forgot-password, reset-password, and resend-verification have separate strict counters. Refresh and logout have separate higher limits; verify-email has its own moderate limit. Controllers call DAOs, and only DAOs import Mongoose models. Email is the only service in Phase A.
- JWTs use distinct secrets. Access tokens expire in 15 minutes and include a session version; refresh tokens expire in 7 days, include a `jti`, rotate via a conditional atomic DAO update, and are stored only as SHA-256 hashes. Current refresh-token `jti` and `iat` claims allow the exact current JWT to be reissued during the 10-second previous-token grace window without storing a raw token. Older reuse revokes the session. Logout and password reset revoke the session version and clear current and previous refresh state.
- Verification links expire after 24 hours; reset links expire after 15 minutes. Both are random 32-byte tokens stored only as SHA-256 hashes and consumed atomically.
- CORS allows only `CLIENT_URL` with credentials. Morgan logs method/status/timing only, never request URLs or tokens.
- React Router renders Discover at the root and guards Studio alongside the other private explorer routes.
- Redux stores access tokens in memory only. RTK Query runs one shared refresh on app load, including React StrictMode remounts, and uses `async-mutex` to serialize one refresh-and-retry after an eligible 401. A refresh 429/network/5xx error preserves auth state and offers an explicit retry instead of redirecting to login.
- Vite proxies `/api` to `API_TARGET`, defaulting to `http://localhost:5000`. Compose sets it to `http://server:5000` and runs Vite with `--host 0.0.0.0`.
- Compose bind-mounts client and server source for development reloads. The server requires `server/.env` via `env_file`; do not commit it.
- Studio.tsx uses the shared channelApi RTK Query cache with user-scoped keys and active-job polling. AudienceIdeas.tsx hands validated saved ideas to the existing useStudio writing job poller. Workflow.tsx shares progress with Scripts.
- The explorer hosts Studio and the separate profile settings page. The old dashboard and its sample mode remain absent. Mock providers are confined to the server integration fixture.
- YouTube API access uses only the optional server-side `YOUTUBE_API_KEY`, sent in the `X-goog-api-key` header. The API key is never sent to the client or included in URLs/logs/errors. Without the key, channel routes return HTTP 503 while the application can still start.
- Channel and video persistence is scoped to the authenticated user. Refresh fetches complete before transactional replacement, so failed fetches preserve stored data. Refresh locks and per-user rate limits prevent concurrent/excess requests; data older than 30 days is not served.
- Comment import uses `commentThreads.list` only, with the API key in `X-goog-api-key`, up to five 100-thread pages, and no YouTube calls during comment search/listing. Comment records and import status are user/video scoped; atomic locks and cooldowns prevent overlapping or excessive imports. Successful imports replace stored threads transactionally, while failures retain the previous fetched comments.
- Comment import jobs use BullMQ over Redis with ioredis. Queue and worker connections accept the configured Redis URL (including the Compose `redis` hostname); the worker uses `maxRetriesPerRequest: null`. Job IDs avoid BullMQ's reserved colon delimiter. Enqueue failures log the underlying error once and release the import lock without starting a cooldown; client-visible failure messages are deduplicated. Locks are user/video scoped and stale queued/running/importing records are atomically recovered during status reads or new import attempts; legacy records showing `running` at 100% with fetched comments are recognized as completed. Successful imports persist completion and 100% progress together, without a trailing status update that could revert them. A request returns a protected job ID instead of running YouTube fetches synchronously. The worker validates channel/video ownership, reports queued/running/progress/completed/failed state, retries transient failures up to three attempts with exponential backoff, and times out safely. Quota and permission failures are terminal; disconnect removes the owner’s ability to complete or see an in-flight job. Redis failures return a clear 503 while the API and worker can remain running. Finished jobs are retained briefly and pruned automatically.
- Comment import indexes are created explicitly after MongoDB connects, before the API starts listening. Startup drops the old `userId_1_jobId_1` index when present, then creates the schema indexes including the unique `userId_jobId_partial` index with a string-type partial filter.
- Transcripts are embedded in user-scoped video records, with one transcript per video and `source: 'manual'` for current saves (`youtube` remains available for future imports). Refresh marks the current latest 50 and removes old videos only when they have no transcript; older transcript-bearing videos remain accessible by their video URL but do not appear in the latest list. Disconnect deletes their video records and transcripts together.
- Transcript content is accepted only as plain text with `text` or `srt` format, capped at 200,000 characters, and checked for binary control content. Only the transcript PUT route gets the larger JSON body limit; the app-wide body limit remains 16 KB. Transcript endpoints use authentication, channel/video ownership checks, and a per-user/per-video rate limit.
- YouTube caption authorization uses a server-side OAuth authorization-code exchange and a signed, five-minute state JWT bound to the authenticated user. It requests only `youtube.force-ssl`; `channels.list(mine=true)` must include the connected channel before a refresh token is stored. Refresh tokens use AES-256-GCM with a random IV and an environment-provided 32-byte key; encrypted values are user-scoped and excluded from normal queries. Access tokens are never persisted or returned. The callback redirects only to the configured client origin; OAuth errors are represented by safe status codes in the Settings URL. Caption tracks/downloads use the authorized access token on demand, preferring non-ASR tracks, then save cleaned content with `source: 'youtube'`.
- Day 8 insight analysis cleans and deduplicates 5 to 150 comments, drops empty/spam-like text, caps transcript context, and sends no author names to Gemini. Results use structured JSON but are server-validated: unsupported comment IDs are removed, counts are computed from supporting IDs, and unsupported conclusions are marked as inference. Analysis jobs share the existing BullMQ queue and persist user/video-scoped status and progress. Insight records are cached by cleaned comment/transcript source version and deleted on comment refresh/removal, transcript changes, video removal, or channel disconnect.
- OAuth configuration is optional. Missing settings disable YouTube authorization/import only; the app and manual transcript paste/upload remain available. Docker Compose passes optional Google settings from `server/.env` via its existing `env_file`.
- The root `.gitignore` already contained rules for `node_modules`, `dist`, and `.env` and was left unchanged.

## Environment

The server reads `MONGODB_URI`, `PORT`, `NODE_ENV`, `REDIS_URL`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `CLIENT_URL`, optional `YOUTUBE_API_KEY`, optional Gemini variables (`GEMINI_API_KEY`, `GEMINI_MODEL`), optional SMTP variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`), and optional YouTube OAuth variables (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY`). Production requires distinct unique random token secrets of at least 32 characters, `CLIENT_URL`, and complete SMTP settings. `YOUTUBE_API_KEY`, Gemini variables, and all Google OAuth variables are optional; the application starts without them. `GEMINI_MODEL` defaults to `gemini-3.1-flash-lite`. `REDIS_URL` defaults to local Redis and Compose uses the `redis` service hostname. YouTube OAuth requires all four values; `TOKEN_ENCRYPTION_KEY` must be 32 random bytes encoded as 64 hexadecimal characters. Generate one with `openssl rand -hex 32`.

For the local Google OAuth Web application, register this exact Authorized redirect URI and set the same value as `GOOGLE_REDIRECT_URI`: `http://localhost:5000/api/v1/channel/youtube/oauth/callback`. Production must register the exact HTTPS callback URL for its API host. The server Docker Compose service passes these optional values from `server/.env` through its `env_file`. Keep actual values only in the ignored local `server/.env`.

## Studio routes and configuration

All paths below use /api/v1. Studio, account and checkout routes require the existing access token. Job inputs stay in MongoDB with an expiry and are cleared on completion. User and task IDs go to Redis. The writing queue uses capped structured Gemini responses. Settings counts attempts using UTC windows, including retries. Only server-side billing events can select a paid allowance.

| Area | Endpoints |
| --- | --- |
| Research | GET /ideas, POST /ideas/generate, PATCH /ideas/:id |
| Voice | GET, PUT, DELETE /style-profile and POST /style-profile/generate |
| Writing | GET, POST /scripts and GET, PATCH, DELETE /scripts/:id |
| Revision and review | GET /scripts/:id/revisions, POST /scripts/:id/feedback, GET /writing-jobs/:id |
| Chat | GET, POST /chat/threads, DELETE /chat/threads/:id and GET, POST /chat/threads/:id/messages |
| Account | PATCH, DELETE /account, PATCH /account/password, GET /account/usage and /account/export |
| Test billing | GET /billing, POST /billing/subscriptions, /billing/verify and raw signed /billing/webhook |
| Identity | Public GET /auth/google for client ID and POST /auth/google with a credential |
| Health | GET /ready checks Mongo and Redis |

Use the example config for variable names. Production requires HTTPS, explicit Redis and SMTP, and DAILY_LIMIT, MONTHLY_LIMIT and DAILY_CHAT_LIMIT. Set GOOGLE_SIGN_IN_CLIENT_ID separately for identity. Set monthly and yearly test plans and associated quota variables only for test checkout. Development without SMTP does not deliver or print login links.

Run `bash scripts/check.sh` with Redis. Then run `bash scripts/integration.sh` against a disposable local Mongo replica and `bash scripts/container-smoke.sh` for isolated production image checks. See README.md.

## API

### Studio ideas and drafts

- Authenticated `GET /api/v1/ideas/workspace` returns the session owner's visible saved ideas plus recent public reviews deduplicated by video from the latest 50 non-dismissed public idea rows. Connected channel history and drafts use their existing account-scoped queries.

- Authenticated `GET /api/v1/explore/channel-options?ids=...` resolves up to 50 channel IDs per batch. Studio passes `{studio:true}` to the existing public video review POST. The worker uses the server-resolved video and channel plus matching comment references to upsert an idea in the review transaction. `GET /api/v1/ideas/public?videoId=...` returns the caller's unexpired, non-dismissed public-video ideas. Save, dismiss and draft actions reuse existing routes.

- Authenticated `POST /api/v1/scripts/manual` validates title (350 characters) and content (20,000 characters), creates a private draft with the session owner and returns scriptId. It uses the existing Script schema and skips AI. Topic generation still uses `POST /api/v1/explore/scripts`.

- `GET /api/v1/ideas` and `POST /api/v1/ideas/generate` optionally accept `?videoId=<11-character ID>`. Scoped requests rank before limiting within that upload, keep a separate source hash, filter saved evidence by video and return a generated flag even after dismissals. Requests without the parameter retain channel-wide behavior.
- `PATCH /api/v1/ideas/:id` accepts saved or dismissed state. `POST /api/v1/scripts` takes a saved ideaId, length, optional regenerate and optional brief. Supplying the brief requests the production kit and narration with the idea's evidence. Existing callers without a brief retain their original output format.
- Local Google sign-in uses GOOGLE_SIGN_IN_CLIENT_ID or GOOGLE_CLIENT_ID. Public uploads use YOUTUBE_API_KEY. Analysis and writing use GEMINI_API_KEY and optional GEMINI_MODEL. See README.md for the local Compose command.

### Account preferences

Authenticated `PATCH /api/v1/account/preferences` accepts `{ group, value }` for writing, discovery or recording. The server validates and updates one group atomically on the signed-in user. Account reads and personal exports include preferences. Writing can follow the device language or pin an output language. Optional opening and writing notes go to the model during generation.

### Creator writing

The script language picker uses creatorpilot.scriptLanguage in local storage. Selecting English, Hindi or Hinglish sets the brief language default. Output language can override it per draft. The script shelf and untouched starter content switch immediately. User text and saved drafts stay intact. Production and feedback prompts specify Devanagari Hindi or Roman Hinglish. No API schema changes.

POST /api/v1/explore/scripts accepts adaptation with text (12,000 characters), request (600), and up to four prior request strings (600 each). The tailor job uses existing chat limits. GET /api/v1/writing-jobs/:id resolves narration from the owner-scoped saved script and returns content, reply and scriptId. Deleted drafts are unavailable. The script route permits 128 KB JSON for multilingual text.

Authenticated POST /api/v1/explore/scripts accepts an optional brief with format, language, tone, audience and action for a topic or selected comment IDs and page tokens. To adapt a saved draft, submit sourceScriptId with length short. The writing worker resolves the current user's unexpired source, retains evidence and caps derived expiry at the source and style deadlines. The production1 cache key includes normalized direction and source ID and content for adaptations. The same writing call produces narration and bounded kit fields. GET /api/v1/scripts/:id includes brief, duration, kit and sourceScriptId when present.

### `GET /api/v1/health`

When MongoDB is connected, responds with HTTP 200:

```json
{
  "success": true,
  "message": "Health check successful.",
  "data": { "db": "connected" }
}
```

Errors use `{ "success": false, "message": "...", "errors": [] }`. A disconnected database returns HTTP 503; an unknown route returns HTTP 404.

### Phase A auth

The router at `/api/v1/auth` exposes register, verify-email, resend-verification, login, refresh, logout, me, forgot-password, and reset-password. Validation failures use `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }`. Login returns the same `Invalid credentials` 401 for a missing account or wrong password; correct credentials for an unverified account return 403. Resend and forgot-password responses do not disclose whether an account exists.

### Public YouTube channel data

The protected router at `/api/v1/channel` exposes:

- `POST /api/v1/channel` with `{ "url": "youtube.com/@handle" }` or a `youtube.com/channel/UC…` URL to connect one channel for the authenticated user.
- `GET /api/v1/channel` for the user's connection state; an unconnected channel returns HTTP 200 with `connected: false`.
- `POST /api/v1/channel/refresh` and `DELETE /api/v1/channel` to refresh or disconnect (deleting the user's stored channel/videos).
- `GET /api/v1/channel/videos` with `page`, `limit`, `search`, `sortBy` (`publishedAt`, `views`, `likes`, `comments`, `title`), and `order` (`asc`, `desc`) query parameters.
- `GET /api/v1/channel/videos/:videoId` for a video belonging to that user's connected channel.
- `POST /api/v1/channel/videos/:videoId/comments/import` to queue a comment import and return HTTP 202 with a protected job ID.
- `GET /api/v1/channel/jobs/:jobId` to read status, progress, attempts, retryability, and failure details for a job owned by the authenticated user.
- `GET /api/v1/channel/videos/:videoId/comments/status` for import state, count, last fetched time, cooldown, and safe error message.
- `GET /api/v1/channel/videos/:videoId/comments` with `page`, `limit`, `search`, `sortBy` (`time`, `likes`), and `order` (`asc`, `desc`) to list stored comments.
- `GET /api/v1/channel/videos/:videoId/transcript` to read a transcript or return `transcript: null`.
- `PUT /api/v1/channel/videos/:videoId/transcript` with `{ "text": "...", "format": "text" | "srt" }` to save or replace a transcript. Text must be non-empty, plain text, and no more than 200,000 characters. SRT cue numbers and timestamps are removed, as are timestamp-only lines in pasted text.
- `DELETE /api/v1/channel/videos/:videoId/transcript` to delete a saved transcript.
- `GET /api/v1/channel/youtube/oauth/start` to begin the protected YouTube authorization-code flow; it returns a Google authorization URL. The Google callback is `GET /api/v1/channel/youtube/oauth/callback` and redirects to Settings with a safe outcome code.
- `GET /api/v1/channel/youtube/oauth/status` to read the current user's YouTube caption authorization state, and `DELETE /api/v1/channel/youtube/oauth` to revoke and remove it.
- `POST /api/v1/channel/videos/:videoId/captions/import` to list caption tracks, prefer a manual track over ASR, download SRT and save it as the video's `source: 'youtube'` transcript. This is on demand and uses the signed-in user's authorization.
- `POST /api/v1/channel/videos/:videoId/insights/analyze` to queue a protected, user-scoped Gemini audience analysis.
- `GET /api/v1/channel/videos/:videoId/insights` to read analysis status, progress, errors, and supporting comment excerpts.
- `GET /api/v1/channel/insights` to list the authenticated user's analyzed videos and top insights.

Responses use the common API envelope. Channel/video/comment responses include `fetchedAt`; stale data older than 30 days is not returned. Video list records include `hasTranscript`. YouTube supplies only public channel data, the latest 50 uploaded videos, and on-demand comment threads; hidden subscriber, like, and comment counts are represented as `null`. Comment listing and search use stored data only. Transcript responses render as plain text in the client. The YouTube OAuth grant is separate from CreatorPilot sign-in; refresh tokens are encrypted at rest and never sent to the client. No `search.list` or client-side API-key use is implemented. Channel refresh, comment import, authorization actions, and caption import are rate limited.

## Useful commands

Run each app's commands from its directory:

```sh
npm ci
npm run dev
npm run typecheck
npm run build
npm start # server production entry point
```

From the project root, local containers start with `docker compose up --build` once `server/.env` is configured.

## Studio implementation history

### 2027-01-02 · Personal Studio workspace

- Moved random browsing to Discover and added a direct handoff to Studio. Recent projects brings together saved work and analysis history. Saved ideas reopen in the script brief.
- Both typechecks and builds, 82 tests, isolated MongoDB integration and mocked worker/browser flows passed. Checked two-account isolation, saved idea to editor, teleprompter, failed jobs and 409 recovery. Checked light and dark layouts at 320, 390, 800 and 1360 px. Live providers unverified.

### 2027-01-02 · Random videos in Studio

Verified random default, four distinct creators in the first four slots, Shuffle, opening audience analysis and switching back to connected uploads with a mixed-channel Chrome fixture at desktop and mobile widths in both themes. Both builds, typechecks, 82 tests and isolated integrations passed.

### 2027-01-02 · Studio public audience research

Added public channel and video switching, saved channels and subscription selection. Verified both builds and typechecks, 82 tests, isolated Mongo and workflow integrations, private access across accounts and unchanged primary uploads. Chrome checks covered desktop and mobile in light and dark, handle and name search, shared, Shorts and watch links, invalid links, simulated subscriptions and reopening a generated script. Providers were mocked. No model or auth changes.

### 2027-01-02 · Private topic scripts

Added From topic alongside From audience with English, Hindi and Hinglish controls. Both builds and typechecks, 82 tests and isolated integrations passed. Two-account API checks verified ownership, library isolation and denial of cross-account reads, revisions, edits, deletion and job access. Chrome verified manual and mocked AI saves, reopening, responsive layouts in both themes and the existing audience workflow. No live AI calls.

### 2027-01-02 · Fix server test CI environment

The server CI job sets `NODE_ENV=test` and a placeholder MongoDB URI for database-free tests. Redis-backed tests continue using the job service. Verified typecheck, build and 82 tests.

### 2027-01-01 · Creator workflow

Adapted the backup branch's typed channel queries, upload selection, analyzed video lookup and idea actions inside Explorer. Handled blank YouTube descriptions before required-field validation. No database schema or authentication changes.

Verified both typechecks and builds, 82 tests, isolated Mongo integration and `bash scripts/workflow.sh` with fresh MongoDB and Redis, real workers and mocked YouTube and Gemini. Chrome checks used a temporary account at 320, 390, 800 and 1360 px in light and dark. Covered connection through playback, job failures, retries, empty imports, 409s and API errors. Local readiness passed. Live Google sign-in, provider quota, Gemini output quality and deployment remain unverified.

### 2027-01-01 · Creator account settings

Verified 82 tests, both builds, local readiness and isolated MongoDB checks for preferences, owner isolation and export. Desktop and mobile Chrome checks with a simulated account covered profile editing, preference saves, theme sync, password mismatch, export and applying defaults across the studio. No live AI generation or real account changes.

### 2027-01-01 · Lenis and component entrances

Verified 81 tests, both builds and local readiness. Chrome checks covered wheel easing, anchor navigation, back to top, infinite feed reveals, chart sweep, reduced-motion startup and toggling, nested comments, editor wheel isolation, teleprompter playback and theme switching. Browser checks used fixture data.

### 2027-01-01 · Script languages

Localized the eight script picks, workshop, brief, follow-up composer, editor, production kit and teleprompter controls. Verified 81 tests, both builds, app readiness and mobile Chrome fixtures for language persistence, draft safety, all starters, rewriting, output overrides and mixed-page follow-ups. Live Gemini language quality remains unverified.

### 2027-01-01 · Script picks and subscription insights

Verified 80 tests, both builds, isolated MongoDB versioning and deletion, local readiness, and Chrome fixtures for shuffle, guest continuation, iterative chat, version restoration, subscription navigation, public ranking, paging, private analytics and infinite scroll. Live Google subscription data and paid Gemini output were not exercised.

### Appearance and loading states

Added dark mode, a ripple transition, smooth scrolling, animated skeletons and thumbnail fades. Verified 79 tests, type checks, both builds, a local production container smoke test including the theme asset, and Chrome fixtures covering widths 320–1280, device preference, persistence, keyboard switching, reduced motion, scrolling, paging and slow or failed images.

### 2026-12-31 · Creator production workflow

Added creative direction, separate filming and publishing notes, and saved draft adaptation to Shorts. Verified 79 tests, both type checks and builds, isolated MongoDB integration with a mock writer, and mobile Chrome with simulated authentication and writing jobs. Checked sign-in continuation, kit clipboard output, unsaved edit protection and Hindi follow-ups with comments from multiple pages. The local readiness check reported MongoDB and Redis connected. Live Gemini output quality and deployment remain unverified.

### Fix active-job polling and dashboard feedback

Studio roadmap follows CreatorPilot_Complete_Spec.md in order. Fixed opaque header, duplicate connection notices and comment loading. Run bash scripts/check.sh with Redis. SMTP delivery and visual verification pending. Server tests with Redis, both typechecks and builds, and diff check passed.

### Align audience analysis with source and freshness rules

Insights now use 5–150 usable comments, model and title cache keys, structured Gemini output, alias IDs, and import freshness checks. Real Gemini acceptance pending. Server tests with Redis, both typechecks and builds, and diff check passed.

### Add ranked ideas and linked comment evidence

GET and generate ideas reuse stored insights without another provider call. PATCH saves or dismisses. Coverage uses exact question matches and existing transcript flags, so paraphrases can be missed. Mongo walkthrough pending. Server tests with Redis, both typechecks and builds, and diff check passed.

### Build style profiles and background script drafting

Style generation accepts up to five transcripts and pasted samples. Scripts use saved ideas, optional profiles and capped structured output. Writing tasks store input temporarily in Mongo and pass IDs through Redis. GET writing-jobs/:id tracks status. Provider and database checks pending. Server tests with Redis, both typechecks and builds, and diff check passed.

### Add script revisions, feedback and sourced research chat

Scripts retain 20 revisions with explicit restore. Review uses saved text. Chat threads use user-prefixed Mongo text indexes, bounded history and validated citations. Browser back navigation warning and database checks pending. Server tests with Redis, both typechecks and builds, and diff check passed.

### Add account controls, data lifecycle and usage reservations

Account routes support name, password, export, usage and confirmed deletion. Mongo transactions serialize reservations. Failed attempts count. Production requires configured quotas. Real revocation, concurrency and deletion need isolated verification. Server tests with Redis, both typechecks and builds, and diff check passed.

### Add test-only Razorpay subscriptions and signed webhook processing

Settings checkout uses configured plan IDs and labels. Webhook state governs usage reservations. Verified signatures and test fixtures. Sandbox provider checkout pending. Server tests with Redis, both typechecks and builds, and diff check passed.

### Harden job recovery, logging, stale data and Mongo integration coverage

68 server tests and a disposable Mongo 8 replica test passed, including concurrent limits, signed event fixture logic, duplicate events, editing, chat retrieval and account erasure. Mock API Chrome checks passed at 375 and 1280 pixels for four dashboard pages and keyboard evidence and drawer controls. Server runtime and client npm audits returned zero findings. No live services tested. Server tests with Redis, both typechecks and builds, and diff check passed.

### Prepare production containers and private beta release checklist

Production Docker targets built locally. Readiness checks Mongo and Redis. Draft legal pages, release gates and rollback are documented in RELEASE.md. A synthetic Mongo dump restored into a separate test namespace with a verified value. No deployment or invitations. Server tests with Redis, both typechecks and builds, and diff check passed.

### Verify Google sign-in and exercise production containers

69 tests passed, plus Mongo identity linking, password preservation, duplicate account and isolation checks. Both production images ran on an internal network. Nginx checks passed for readiness, health, Google config, protected API denials, dashboard deep link and draft legal pages. Google browser consent still needs a registered test client. Server tests with Redis, both typechecks and builds, and diff check passed.

### Propagate source expiry and verify account lifecycle through Nginx

70 tests passed. Mongo fixtures verified expiry propagation to ideas and scripts. Reanalyze older insights lacking expiry metadata. The isolated production smoke test now verifies password login, authenticated export, chat creation, wrong-password denial, account deletion and immediate access revocation. Chrome layout and keyboard checks repeated successfully. Set TRUSTED_PROXY_HOPS for the verified ingress topology. Server tests with Redis, both typechecks and builds, and diff check passed.
