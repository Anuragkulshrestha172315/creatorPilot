set -e
logs=$(mktemp -d)
export NODE_ENV=test MONGODB_URI=mongodb://127.0.0.1/unused
(cd server && npm test && npm run typecheck && npm run build) >$logs/server.log 2>&1 &
pid=$!
(cd client && export CI=true NODE_ENV=production && npm run typecheck && npm run build) >$logs/client.log 2>&1 || { tail -35 $logs/client.log; exit 1; }
wait "$pid" || { tail -40 $logs/server.log; exit 1; }
grep -E 'pass|fail [0-9]' $logs/server.log | tail -3
tail -1 $logs/client.log
git diff --check
