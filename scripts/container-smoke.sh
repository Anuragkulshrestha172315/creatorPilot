#!/usr/bin/env bash
# Local disposable smoke test. Requires Docker.
set -eu
tag="pilot-smoke-$$"
if [ "${1:-}" = render ]; then
  docker build -q -t "$tag-api" .
  web="$tag-api"
else
  docker build -q --target production -t "$tag-api" server
  docker build -q --target production -t "$tag-web" client
  web="$tag-web"
fi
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
if [ "$web" = "$tag-api" ]; then
  set -- -e RENDER_EXTERNAL_URL=https://pilot.invalid -e PORT=8080 -e TRUSTED_PROXY_HOPS=1
else
  set -- -e CLIENT_URL=https://pilot.invalid
fi
docker run -d --rm --network "$tag" "$@" --name "$tag-api" --network-alias server \
  -e "MONGODB_URI=mongodb://mongo:27017/fixture?replicaSet=pilot" -e REDIS_URL=redis://redis:6379 \
  -e ACCESS_TOKEN_SECRET="$(openssl rand -hex 32)" \
  -e REFRESH_TOKEN_SECRET="$(openssl rand -hex 32)" -e DAILY_LIMIT=1 -e MONTHLY_LIMIT=1 -e DAILY_CHAT_LIMIT=1 \
  -e SMTP_HOST=mail.invalid -e SMTP_PORT=465 -e SMTP_USER=fixture -e SMTP_PASS=fixture -e MAIL_FROM=test@pilot.invalid "$tag-api"
if [ "$web" = "$tag-web" ]; then docker run -d --rm --network "$tag" --name "$tag-web" "$tag-web"; fi
for i in $(seq 1 30); do
  if docker exec "$tag-api" node -e "fetch('http://$web:8080/api/v1/ready').then(r=>process.exit(r.ok?0:1))" 2>/dev/null; then break; fi
  sleep 1
done
docker exec "$tag-api" node --input-type=module -e "
for(const [route,status] of [['/api/v1/health',200],['/api/v1/ready',200],['/api/v1/account/export',401],['/api/v1/ideas',401],['/api/v1/auth/google',200],['/api/v1/account',401],['/profile',200],['/saved',200],['/mine',200],['/privacy',200],['/terms',200]]){
 const res=await fetch('http://$web:8080'+route);
 if(route==='/profile'){
   const html=await res.text();
   if(!html.includes('/theme.js')||!(await fetch('http://$web:8080/theme.js')).headers.get('content-type')?.includes('javascript'))process.exit(1);
   const file=html.match(/src=\x22(\/assets\/[^\x22]+[.]js)\x22/);
   if(!file||!(await fetch('http://$web:8080'+file[1])).headers.get('content-type')?.includes('javascript'))process.exit(1);
 }
 console.log(route,res.status);
 if(res.status!==status)process.exit(1);
}"
# Exercise real password sessions, authentication boundaries and account deletion.
docker exec -i -e WEB_HOST="$web" "$tag-api" node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
import {UserModel} from './dist/models/User.js';
await mongoose.connect(process.env.MONGODB_URI);
const password=randomUUID()+'123Ab';
const email='fixture@pilot.invalid';
const row=await UserModel.create({name:'Smoke',email,password,emailVerified:true});
const origin='http://'+process.env.WEB_HOST+':8080/api/v1/';
let token;
async function request(path,method='GET',body,expected=200){
 const headers={'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const res=await fetch(origin+path,{method,headers,body:JSON.stringify(body)});
 const json=await res.json();
 assert.equal(res.status,expected,path+' '+json.message);
 return json.data;
}
token=(await request('auth/login','POST',{email,password})).accessToken;
assert.equal((await request('auth/me')).user.email,email);
await request('account','PATCH',{name:'Updated',bio:'Creator',niche:'Learning'});
assert.equal((await request('account')).niche,'Learning');
const id='abcdefghijk';
await request('account/saved','PATCH',{id,save:true});
assert.deepEqual((await request('account')).saved,[id]);
assert.equal((await request('account/export')).user.bio,'Creator');
await request('account/saved','PATCH',{id,save:false});
assert.deepEqual((await request('account')).saved,[]);
assert.equal((await request('account/export')).user.name,'Updated');
assert.equal((await request('account/usage')).daily,0);
await request('chat/threads','POST',{title:'Fixture'});
assert.equal((await request('chat/threads')).length,1);
await request('account','DELETE',{password:'wrong'},403);
await request('account','DELETE',{password});
await request('auth/me','GET',undefined,401);
assert.equal(await UserModel.exists({_id:row._id}),null);
await mongoose.disconnect();
console.log('Verified password login, profile, bookmarks, chat thread and session revocation after deletion.');
JS
