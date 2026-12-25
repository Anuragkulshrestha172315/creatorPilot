# CreatorPilot

CreatorPilot is being built as a thoughtful workspace for independent video creators. The current app includes its editorial homepage and Phase A email/password authentication.

## Requirements

- Node.js 22 or newer
- npm
- MongoDB Atlas connection string
- Docker and Docker Compose (optional)

## Configure the server

Copy `server/.env.example` to `server/.env`, then set the MongoDB URI and two different, unique random token secrets (at least 32 characters each). Production rejects the example secret placeholders. Keep `server/.env` private and out of version control.

Email is optional in development: when SMTP is not configured, verification and reset links are written to the server console. Production requires the complete SMTP configuration and `CLIENT_URL`.

## Run locally with npm

In one terminal:

```sh
cd server
npm ci
npm run dev
```

In another terminal:

```sh
cd client
npm ci
npm run dev
```

Open the Vite URL shown by the client, usually <http://localhost:5173>. Vite proxies `/api` requests to the server at `http://localhost:5000`.

## Phase A email authentication

The API is mounted at `/api/v1/auth`:

- `POST /register`, `POST /verify-email`, `POST /resend-verification`
- `POST /login`, `POST /refresh`, `POST /logout`, `GET /me`
- `POST /forgot-password`, `POST /reset-password`

Registration requires email verification before login. Access tokens stay in client memory. Refresh tokens rotate in an HttpOnly cookie; only SHA-256 token hashes are persisted. Google sign-in is not part of Phase A.

## Health check and Docker Compose

`GET /api/v1/health` remains available and reports the MongoDB connection. Compose keeps the existing client, server, and Redis services; MongoDB remains external.

```sh
docker compose up --build
```

The client is available at `http://localhost:5173`, the API at `http://localhost:5000`, and Redis at `localhost:6379`.

## Checks

```sh
cd server
npm run typecheck
npm test
npm run build

cd ../client
npm run typecheck
npm run build
```

The server tests exercise token utilities and request validation without connecting to a database.
