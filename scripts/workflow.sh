#!/usr/bin/env bash
# Run against fresh loopback services. Never share the app's worker queues.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd server && npm run build)
mongo_id=''
redis_id=''
cleanup() {
  if [[ -n "$redis_id" ]]; then docker stop "$redis_id" >/dev/null; fi
  if [[ -n "$mongo_id" ]]; then docker stop "$mongo_id" >/dev/null; fi
}
trap cleanup EXIT
mongo_id=$(docker run -d --rm -p 127.0.0.1:27029:27029 mongo:8 mongod --port 27029 --replSet pilot --bind_ip_all)
redis_id=$(docker run -d --rm -p 127.0.0.1:6398:6379 redis:7-alpine)
mongo_shell() {
  docker exec "$mongo_id" mongosh --port 27029 --quiet --eval "$1"
}
for attempt in {1..20}; do
  if mongo_shell 'db.runCommand({ping:1}).ok' >/dev/null 2>&1; then break; fi
  sleep 1
done
mongo_shell 'rs.initiate({_id:"pilot",members:[{_id:0,host:"localhost:27029"}]}).ok'
for attempt in {1..20}; do
  if mongo_shell 'quit(db.hello().isWritablePrimary ? 0 : 1)' >/dev/null; then break; fi
  if [[ "$attempt" == 20 ]]; then echo 'Replica did not elect a primary' >&2; exit 1; fi
  sleep 1
done
node server/tests/workflow.integration.mjs
