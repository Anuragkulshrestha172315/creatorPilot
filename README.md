# CreatorPilot

Day 1 project setup for CreatorPilot, a YouTube creator assistant.

## Requirements

- Node.js 22 or newer
- npm
- MongoDB Atlas connection string
- Docker and Docker Compose (optional)

## Run locally with npm

1. Copy `server/.env.example` to `server/.env`.
2. Set `MONGODB_URI` in `server/.env` to your MongoDB Atlas connection string. Keep this value private.
3. In one terminal:

   ```sh
   cd server
   npm install
   npm run dev
   ```

4. In another terminal:

   ```sh
   cd client
   npm install
   npm run dev
   ```

Open the Vite URL shown in the client terminal. The home page requests `/api/v1/health` through the Vite development proxy.

## Run with Docker Compose

Create `server/.env` as described above, then run this command from the project root:

```sh
docker compose up --build
```

The client is available at <http://localhost:5173>, the API at <http://localhost:5000>, and Redis at `localhost:6379`. Compose does not start MongoDB; the server connects to the Atlas URI in `server/.env`.

## Checks

Run these commands from the relevant project directory:

```sh
cd server
npm run typecheck
npm run build

cd ../client
npm run typecheck
npm run build
```
