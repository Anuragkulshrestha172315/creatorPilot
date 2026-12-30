# CreatorPilot

Open Discover to browse random popular YouTube videos and channels or search by name, handle, channel link or video link. Open a channel to view its public totals, performance chart, all public uploads and top videos. Open a video to review comments, filter viewer requests and draft a follow-up. Scripts also supports original topics with no channel connection. Sort videos by date or views and use Shuffle for another random selection. After sign-in, use Saved for up to 100 channel and video bookmarks. Profile lets you edit your display name, channel focus and bio, review usage, manage your password, export your data, sign out or delete your account.

Sign in with Google or email, then use My YouTube to request read-only permission for your channels, subscriptions, public subscribers and historical analytics. Reports for your own videos appear while this session is active. Private subscriptions cannot be listed. Public growth charts show observations collected on distinct days over the last 30 days.

## Development

Use Node 22, MongoDB with transactions (replica set or Atlas), and Redis 7. Install dependencies with `npm ci` in each app directory. Configure the server using the variable names in `server/.env.example`. Keep actual values private. Run `npm run dev` in each directory or use the development Compose file. The client at http://localhost:5173 proxies API requests to port 5000. Use a test SMTP inbox for verification and password reset. The server never prints sign-in links.

The API uses one worker for imports and insights and another for writing. Reserve separate Mongo and Redis instances per environment. Configure YouTube Data API access for discovery and Gemini for analysis and writing.

## Local studio

The alternate Compose configuration for this workspace uses http://localhost:5174 and loopback-only API and Redis ports 5001 and 6380. Start it with `docker compose -p creatorpilot-studio -f docker-compose.yml -f compose.studio.yml up -d --build` using Compose 2.24.4 or newer. Register the actual browser origin with the Google Web client. Enable YouTube Data API v3 and YouTube Analytics API. The public discovery pool defaults to India and can be changed with YOUTUBE_DISCOVERY_REGION.

## Verification

Run `REDIS_TEST_URL=redis://127.0.0.1:6380 bash scripts/check.sh` with studio Redis available. The default Redis test port is 6379. The optional `bash scripts/integration.sh` requires compiled server files and a disposable MongoDB replica on 127.0.0.1 port 27029. It uses only random test databases. For the replica, start an empty MongoDB 8 instance on that port with replica set name pilot and initialize it with a single localhost member.

See [project context](CLAUDE.md), [specification](CreatorPilot_Complete_Spec.md) and [release checklist](RELEASE.md).
