#!/usr/bin/env bash
# Local disposable smoke test. Requires Docker.
set -eu
tag="pilot-smoke-$$"
docker build -q --target production -t "$tag-api" server
docker build -q --target production -t "$tag-web" client
docker network create --internal "$tag"
cleanup() {
  for role in web api redis mongo; do docker stop -t 2 "$tag-$role" >/dev/null 2>&1 || true; done
  docker network rm "$tag" >/dev/null
}
trap cleanup EXIT
docker run -d --rm --network "$tag" --name "$tag-mongo" --network-alias mongo mongo:8 --replSet pilot --bind_ip_all
docker run -d --rm --network "$tag" --name "$tag-redis" --network-alias redis redis:7-alpine
sleep 3
docker exec "$tag-mongo" mongosh --quiet --eval 'rs.initiate({_id:"pilot",members:[{_id:0,host:"mongo:27017"}]})'
docker run -d --rm --network "$tag" --name "$tag-api" --network-alias server \
  -e "MONGODB_URI=mongodb://mongo:27017/fixture?replicaSet=pilot" -e REDIS_URL=redis://redis:6379 \
  -e CLIENT_URL=https://pilot.invalid -e ACCESS_TOKEN_SECRET="$(openssl rand -hex 32)" \
  -e REFRESH_TOKEN_SECRET="$(openssl rand -hex 32)" -e DAILY_LIMIT=1 -e MONTHLY_LIMIT=1 -e DAILY_CHAT_LIMIT=1 \
  -e SMTP_HOST=mail.invalid -e SMTP_PORT=465 -e SMTP_USER=fixture -e SMTP_PASS=fixture -e MAIL_FROM=test@pilot.invalid "$tag-api"
docker run -d --rm --network "$tag" --name "$tag-web" "$tag-web"
for i in $(seq 1 30); do
  if docker exec "$tag-api" node -e "fetch('http://$tag-web:8080/api/v1/ready').then(r=>process.exit(r.ok?0:1))" 2>/dev/null; then break; fi
  sleep 1
done
docker exec "$tag-api" node --input-type=module -e "
for(const [route,status] of [['/api/v1/health',200],['/api/v1/ready',200],['/api/v1/account/export',401],['/api/v1/ideas',401],['/api/v1/auth/google',200],['/dashboard/ideas',200],['/privacy',200],['/terms',200]]){
 const res=await fetch('http://$tag-web:8080'+route);
 console.log(route,res.status);
 if(res.status!==status)process.exit(1);
}"
