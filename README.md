# CreatorPilot

Connect a public YouTube channel, import comments and transcripts, analyze questions, save ideas and draft scripts. The dashboard also includes writing style, revisions, research chat, account exports and optional test subscriptions.

## Development

Use Node 22, MongoDB with transactions (replica set or Atlas), and Redis 7. Install dependencies with `npm ci` in each app directory. Configure the server using the variable names in `server/.env.example`. Keep actual values private. Run `npm run dev` in each directory or use the development Compose file. The client at http://localhost:5173 proxies API requests to port 5000. Use a test SMTP inbox for verification and password reset. The server never prints sign-in links.

The API uses one worker for imports and insights and another for writing. Reserve separate Mongo and Redis instances per environment. Configure YouTube Data API access for channel imports, Gemini for analysis and writing, and optional caption authorization for owner downloads. Pasted transcripts work without the caption grant.

## Verification

Run `bash scripts/check.sh` with local Redis available. The optional `bash scripts/integration.sh` requires compiled server files and a disposable MongoDB replica on 127.0.0.1 port 27029. It uses only random test databases. For the replica, start an empty MongoDB 8 instance on that port with replica set name pilot and initialize it with a single localhost member.

See [project context](CLAUDE.md), [specification](CreatorPilot_Complete_Spec.md) and [release checklist](RELEASE.md).
