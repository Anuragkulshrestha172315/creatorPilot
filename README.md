# CreatorPilot

Open Discover to browse random popular YouTube videos and channels or search by name, handle, channel link or video link. Open a channel to view its public totals, performance chart, all public uploads and top videos. Open a video to review comments, filter viewer requests and draft a follow-up. Scripts also supports original topics with no channel connection. Sort videos by date or views and use Shuffle for another random selection. After sign-in, use Saved for up to 100 channel and video bookmarks. Profile lets you edit your display name, channel focus and bio, review usage, manage your password, export your data, sign out or delete your account.

Sign in with Google or email, then use My YouTube to request read-only permission for your channels, subscriptions, public subscribers and historical analytics. Reports for your own videos appear while this session is active. Private subscriptions cannot be listed. Public growth charts show observations collected on distinct days over the last 30 days.

## Creator workflow

Sign in and choose **Analyze in Studio** on a Discover video to go straight to its comments. [Studio](http://localhost:5174/studio) opens on **Recent projects**. Resume an analysis or draft, open **Saved ideas** to review comments and customize a script, or search **My scripts**. Use **From topic** to write without a video.

In **Studio → From audience**, search by channel name, @handle or YouTube link. Select **Save channel** to keep a channel in the switcher, or choose **My subscriptions** after granting My YouTube access. Select an upload or paste a video link to review public comments, then choose **Analyze with AI**. Save a supported idea and generate a private script. This works independently of the primary channel connection.

For the full import workflow, open [Studio → From audience](http://localhost:5174/studio?source=primary) and connect a channel using its handle or URL. Choose a public upload with at least five distinct, usable comments. Select **Import comments**, **Analyze audience** and **Generate ideas**. Check the supporting comments, select an idea and choose **Save idea**. Optionally customize the brief, then choose **Generate script**. The editor opens automatically. Edit and save the draft, then choose **Teleprompter** and **Start**.

Studio reads public channel data with `YOUTUBE_API_KEY`. Analysis and script writing use `GEMINI_API_KEY` and optional `GEMINI_MODEL`. Set these in `server/.env` and restart the local Compose stack below after edits. Live requests consume provider quota and may incur costs. My YouTube's separate analytics permission is optional.

## Research and recording

Use Videos to search by topic and Channels to search by creator. A handle or video link goes directly to its matching view. Scroll to load more results automatically or use Load more. Filter by duration and sort each incoming batch by views, date or comment count. Select up to eight comments across batches for a follow-up script. Compare up to three public videos across channels during your visit. The selection clears on reload, account changes or leaving the studio. The draft editor supports text export, copy, word count, a reading time estimate and an adjustable teleprompter.

## Render preview

[Create the Render Blueprint](https://render.com/deploy?repo=https://github.com/Anuragkulshrestha172315/creatorPilot/tree/render-studio) from the deployment branch. Authorize repository access if prompted. The Blueprint uses a single Docker web service and internal Key Value in Singapore. Review the plan and limits before applying. Free services can sleep and the free queue is ephemeral. Use durable infrastructure before relying on background jobs.

- In Render supply a dedicated MongoDB replica set URI with database name and network access for the service, a Google Web client ID, YouTube Data API and Gemini keys, and SMTP connection details with a verified sender. Keep secrets out of Git. Choose a mail provider supporting STARTTLS on 2525 because [free web services restrict common SMTP ports](https://render.com/docs/free).
- Render generates session secrets and connects the queue. The app uses RENDER_EXTERNAL_URL unless CLIENT_URL overrides it for a custom domain. Register the exact HTTPS origin in Google Auth Platform and enable YouTube Data and Analytics. Verify /api/v1/ready, /login, /profile, email delivery, sign-in, search and script generation before inviting testers.
- The default per-account allowances are five attempts daily, fifty monthly and five chat attempts daily. Review limits, provider costs, proxy configuration and [launch gates](RELEASE.md). Auto-deploy is off. Run `bash scripts/container-smoke.sh render` to test the combined image with disposable data.

## Development

Use Node 22, MongoDB with transactions (replica set or Atlas), and Redis 7. Install dependencies with `npm ci` in each app directory. Configure the server using the variable names in `server/.env.example`. Keep actual values private. Run `npm run dev` in each directory or use the development Compose file. The client at http://localhost:5173 proxies API requests to port 5000. Use a test SMTP inbox for verification and password reset. The server never prints sign-in links.

The API uses one worker for imports and insights and another for writing. Reserve separate Mongo and Redis instances per environment. Configure YouTube Data API access for discovery and Gemini for analysis and writing.

## Local studio

The alternate Compose configuration for this workspace uses http://localhost:5174 and loopback-only API and Redis ports 5001 and 6380. Start it with `docker compose -p creatorpilot-studio -f docker-compose.yml -f compose.studio.yml up -d --build` using Compose 2.24.4 or newer. Register the actual browser origin with the Google Web client. Enable YouTube Data API v3 and YouTube Analytics API. The public discovery pool defaults to India and can be changed with YOUTUBE_DISCOVERY_REGION.

## Local Google sign-in

In Google Auth Platform → Clients, edit the Web application client matching the public client ID served by /api/v1/auth/google. The server prefers GOOGLE_SIGN_IN_CLIENT_ID and falls back to GOOGLE_CLIENT_ID. Under Authorized JavaScript origins, keep existing entries and add both `http://localhost` and `http://localhost:5174` for the studio. Use the exact browser origin without a path. See [Google setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

Reload /login and check that the Google button opens the account chooser. A 403 on /gsi/button with an origin error means Google has rejected the browser origin before a credential reaches the API. After signing in, check /profile and refresh to confirm session persistence.

## Verification

For a full API workflow with mocked YouTube and Gemini, run `bash scripts/workflow.sh` from the repository root with server dependencies installed and Docker running. It builds the server, starts temporary MongoDB 8 and Redis 7 containers, runs the real API and workers with an isolated test account, and removes the containers. Leave loopback ports 27029, 6398 and 5098 free. The fixture exercises password login, upload discovery, comment import, insights, evidence, scoped ideas, save and dismissal, draft generation, editing and expiry. It does not load the server environment file or call external providers.

Run `REDIS_TEST_URL=redis://127.0.0.1:6380 bash scripts/check.sh` with studio Redis available. The default Redis test port is 6379. The optional `bash scripts/integration.sh` requires compiled server files and a disposable MongoDB replica on 127.0.0.1 port 27029. It uses only random test databases. For the replica, start an empty MongoDB 8 instance on that port with replica set name pilot and initialize it with a single localhost member.

See [project context](CLAUDE.md), [specification](CreatorPilot_Complete_Spec.md) and [release checklist](RELEASE.md).
