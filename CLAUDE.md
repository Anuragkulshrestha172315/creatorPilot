# CreatorPilot Development Context

This file is the maintained project history and current-state reference.

## Maintenance rules

- Read this file before starting each new task.
- After a task is implemented and verified, update the history, current state, and any affected architecture or API notes.
- Mark work complete only after implementation and relevant verification.
- Never add secrets, passwords, API keys, or `.env` contents here.
- Keep entries concise and distinguish implemented work from pending verification.

## Current state

**Day 1, Phase A email authentication, and Day 3 dashboard UI are implemented.** The app has an Express/Mongoose TypeScript ESM API and a React/Vite TypeScript client. The editorial homepage describes CreatorPilot's planned YouTube creator features; the API health endpoint remains available. Email/password auth uses refresh-cookie sessions and RTK Query. The protected dashboard defaults to a disconnected channel state and provides a development-only sample-data preview.

Day 4 YouTube OAuth and channel/video data integration are pending. Google sign-in is postponed until after Day 15.

### Completed

- Server and client setup, scripts, strict TypeScript configuration, and lockfiles.
- MongoDB connection is awaited before the API starts listening.
- `GET /api/v1/health`, common success/error response formats, and 404/error middleware.
- Client home page, React Router, Tailwind, API client, and configurable Vite `/api` proxy.
- Phase A email/password authentication: email verification, login, refresh rotation, logout, profile, forgot-password, and reset-password routes; no registration session is issued before verification.
- Auth persistence uses SHA-256 token hashes and single-use email tokens; passwords are bcryptjs-hashed only when set or changed. Access tokens stay in client memory; refresh tokens use a secure HttpOnly cookie.
- Backend security middleware: Helmet, allowlisted credentialed CORS, body-size limit, independent per-route auth rate limits, cookie parsing, and token-free Morgan request logs.
- Frontend auth: Redux Toolkit/RTK Query, single-flight refresh-on-load under React StrictMode, mutex-protected refresh retry, transient-refresh retry UI, guest/protected routes, and responsive branded forms.
- Day 3 dashboard UI: protected responsive overview, video list with search/sort, video details, account/channel settings and profile analytics, avatar account menu, disabled upcoming navigation, and a development-only sample preview. The Profile page validates YouTube channel link formats locally; preview analytics use sample data only. No YouTube API or OAuth integration is included.
- Database-free server tests cover token helpers, password hashing, request validation, and auth rate-limit separation.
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

### Pending

- Day 4: YouTube OAuth and channel/video data integration.
- Google sign-in is postponed until after Day 15.

## Tech stack

- Node.js `>=22`, npm, TypeScript, ESM.
- Server: Express 5, Mongoose 9, dotenv, bcryptjs, jsonwebtoken, express-validator, Nodemailer, Helmet, CORS, cookie-parser, express-rate-limit, Morgan, tsx.
- Client: React 19, Vite 6, React Router 7, Tailwind CSS 3, Redux Toolkit, RTK Query, React Redux, async-mutex.
- Local development containers: `node:22-alpine` client/server and `redis:7-alpine`.
- MongoDB is hosted externally (Atlas); there is no MongoDB Compose service.

## Folder structure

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
│       ├── pages/{auth pages,DashboardPage,VideosPage,VideoDetailPage,SettingsPage,ProfilePage}.tsx
│       ├── components/{Brand,auth/*,dashboard/*}.tsx
│       ├── hooks/useChannelData.tsx
│       ├── features/auth/authSlice.ts
│       ├── services/{apiClient,authApi}.ts
│       ├── store/{store,hooks}.ts
│       └── types/{auth,youtube}.ts
└── server/
    ├── Dockerfile
    ├── .env.example
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── app.ts
        ├── server.ts
        ├── config/{env,db}.ts
        ├── routes/{index.routes,auth.routes}.ts
        ├── controller/{health,auth}.controller.ts
        ├── dao/user.dao.ts
        ├── models/User.ts
        ├── middleware/{auth*,error,notFound,validateRequest}.ts
        ├── services/email.service.ts
        ├── types/{auth.types,express}.*
        └── utils/{AppError,apiResponse,asyncHandler,authTokens,password,refreshTokenState}.ts
```

Both `package-lock.json` files and the remaining project configuration files are present in their respective app directories.

## Architecture and decisions

- The server loads and validates environment configuration, connects to MongoDB, and only then calls `app.listen`.
- Express mounts the API router at `/api/v1`, followed by not-found and error middleware. Relative server imports use `.js` extensions for NodeNext ESM.
- Auth routes run express-validator and independent rate-limit middleware before controllers; login, registration, forgot-password, reset-password, and resend-verification have separate strict counters. Refresh and logout have separate higher limits; verify-email has its own moderate limit. Controllers call DAOs, and only DAOs import Mongoose models. Email is the only service in Phase A.
- JWTs use distinct secrets. Access tokens expire in 15 minutes and include a session version; refresh tokens expire in 7 days, include a `jti`, rotate via a conditional atomic DAO update, and are stored only as SHA-256 hashes. Current refresh-token `jti` and `iat` claims allow the exact current JWT to be reissued during the 10-second previous-token grace window without storing a raw token. Older reuse revokes the session. Logout and password reset revoke the session version and clear current and previous refresh state.
- Verification links expire after 24 hours; reset links expire after 15 minutes. Both are random 32-byte tokens stored only as SHA-256 hashes and consumed atomically.
- CORS allows only `CLIENT_URL` with credentials. Morgan logs method/status/timing only, never request URLs or tokens.
- The client uses React Router; its home page presents planned product capabilities and keeps its internal navigation anchors in-page. The backend health endpoint remains available but is not shown publicly on the homepage.
- Redux stores access tokens in memory only. RTK Query runs one shared refresh on app load, including React StrictMode remounts, and uses `async-mutex` to serialize one refresh-and-retry after an eligible 401. A refresh 429/network/5xx error preserves auth state and offers an explicit retry instead of redirecting to login.
- Vite proxies `/api` to `API_TARGET`, defaulting to `http://localhost:5000`. Compose sets it to `http://server:5000` and runs Vite with `--host 0.0.0.0`.
- Compose bind-mounts client and server source for development reloads. The server requires `server/.env` via `env_file`; do not commit it.
- Dashboard screens read channel and video data through `useChannelData`. The default state is disconnected; its sample fixtures and preview controls are development-only and are excluded from production builds. Preview starts from the disconnected state and can be exited from its banner.
- Profile channel-link validation is local only and displays a "Live data is coming next" message for valid formats. Sample profile totals, chart, and sortable video table are derived from `useChannelData`; public-data growth or period comparisons are not shown.
- The root `.gitignore` already contained rules for `node_modules`, `dist`, and `.env` and was left unchanged.

## Environment

The server reads `MONGODB_URI`, `PORT`, `NODE_ENV`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `CLIENT_URL`, and optional SMTP variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`). Production requires distinct unique random token secrets of at least 32 characters, `CLIENT_URL`, and complete SMTP settings. Google OAuth variables are not read or required in Phase A. Keep actual values only in the ignored local `server/.env`.

## API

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

## Useful commandsa

Run each app's commands from its directory:

```sh
npm ci
npm run dev
npm run typecheck
npm run build
npm start # server production entry point
```

From the project root, local containers start with `docker compose up --build` once `server/.env` is configured.
