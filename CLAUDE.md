# CreatorPilot Development Context

This file is the maintained project history and current-state reference.

## Maintenance rules

- Read this file before starting each new task.
- After a task is implemented and verified, update the history, current state, and any affected architecture or API notes.
- Mark work complete only after implementation and relevant verification.
- Never add secrets, passwords, API keys, or `.env` contents here.
- Keep entries concise and distinguish implemented work from pending verification.

## Current state

**Day 1 project setup is implemented.** The app has an Express/Mongoose TypeScript ESM API and a React/Vite TypeScript client. The home page requests the health endpoint and displays loading, connected, and error states.

No authentication, CORS configuration, or AI features are implemented; they are outside the Day 1 scope.

### Completed

- Server and client setup, scripts, strict TypeScript configuration, and lockfiles.
- MongoDB connection is awaited before the API starts listening.
- `GET /api/v1/health`, common success/error response formats, and 404/error middleware.
- Client home page, React Router, Tailwind, API client, and configurable Vite `/api` proxy.
- Development Dockerfiles and Compose services for client, server, and Redis. MongoDB remains external (Atlas).
- Root README, ignore rules, and GitHub Actions typecheck/build workflow.
- Mongoose was moved to the 9.x line after the 8.x MongoDB driver dependency reported critical audit findings. The current server production dependency audit reports zero vulnerabilities.
- Local `server/.env` was created with private Atlas configuration; its values are intentionally not recorded here.

### Verification status

Verified on 2026-12-24:

- Server: clean `npm ci`, `npm run typecheck`, and `npm run build` passed; `npm audit --omit=dev` reported zero vulnerabilities.
- Client: clean `npm ci`, `npm run typecheck`, and `npm run build` passed.

**Not yet runtime-verified:** Although `server/.env` is now present locally, no live Atlas connection, HTTP health-check request against a connected database, or Docker Compose startup has been tested. Never put environment values in this document or chat.

### Pending

- Runtime smoke test of the API health endpoint against the configured private Atlas connection.
- Optional Docker Compose startup verification.

## Tech stack

- Node.js `>=22`, npm, TypeScript, ESM.
- Server: Express 5, Mongoose 9, dotenv, tsx.
- Client: React 19, Vite 6, React Router 7, Tailwind CSS 3.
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
│       └── services/apiClient.ts
└── server/
    ├── Dockerfile
    ├── .env.example
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── app.ts
        ├── server.ts
        ├── config/{env,db}.ts
        ├── routes/index.routes.ts
        ├── controller/health.controller.ts
        ├── middleware/{error.middleware,notFound.middleware}.ts
        └── utils/{AppError,apiResponse,asyncHandler}.ts
```

Both `package-lock.json` files and the remaining project configuration files are present in their respective app directories.

## Architecture and decisions

- The server loads and validates environment configuration, connects to MongoDB, and only then calls `app.listen`.
- Express mounts the API router at `/api/v1`, followed by not-found and error middleware. Relative server imports use `.js` extensions for NodeNext ESM.
- The client uses React Router; its home page calls the API through `services/apiClient.ts`.
- Vite proxies `/api` to `API_TARGET`, defaulting to `http://localhost:5000`. Compose sets it to `http://server:5000` and runs Vite with `--host 0.0.0.0`.
- Compose bind-mounts client and server source for development reloads. The server requires `server/.env` via `env_file`; do not commit it.
- The root `.gitignore` already contained rules for `node_modules`, `dist`, and `.env` and was left unchanged.

## Environment

The server reads `MONGODB_URI` (required), `PORT` (defaults to `5000`), and `NODE_ENV` (defaults to `development`). `server/.env.example` documents the variables with a non-secret placeholder. Keep actual values only in the ignored local `server/.env`.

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
