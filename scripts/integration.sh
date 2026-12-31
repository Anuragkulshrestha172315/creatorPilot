set -eu
cd server
NODE_ENV=test node --test tests/mongo.integration.mjs
