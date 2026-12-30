import test from 'node:test';
import assert from 'node:assert/strict';
import {rankIdeas} from '../dist/dao/studio.dao.js';
import {createStudioController} from '../dist/controller/studio.controller.js';
test('rank real evidence before hypotheses, cap ten',()=>{
 const items=rankIdeas([{count:100,hypothesis:true},...Array.from({length:12},(_,count)=>({count,hypothesis:false}))]);
 assert.equal(items.length,10);
 assert.equal(items[0].count,11);
});
test('foreign idea updates use session identity and return 404',async()=>{
 const c=createStudioController({dao:{changeIdea:async u=>u==='owner'?{}:null}});
 const error=await new Promise(resolve=>c.update({authUser:{id:'other'},params:{id:'a'.repeat(24)},body:{userId:'owner',state:'saved'}},{},resolve));
 assert.equal(error.statusCode,404);
});
import {createWriter} from '../dist/services/writing.service.js';
import {createWritingController} from '../dist/controller/studio.controller.js';
test('style and script generation isolate untrusted data, reject incomplete fields',async()=>{
 const generate=createWriter({apiKey:'test',model:'mock',fetchImpl:async(_,init)=>{
  const body=JSON.parse(init.body);
  assert.doesNotMatch(JSON.stringify(body.systemInstruction),/secret-sample/);
  assert.doesNotMatch(JSON.stringify(body.contents),/test@example/);
  return Response.json({candidates:[{content:{parts:[{text:'{}'}]}}]});
 }});
 await assert.rejects(generate('write',{text:'secret-sample test@example.com'},['hook'],100),/Invalid writing/);
});
test('draft, style and writing job queries always take identity from authentication',async()=>{
 const mine=async u=>u==='other'?null:{};
 const c=createWritingController({dao:{script:mine,profile:mine,task:mine,savedIdea:mine}});
 for(const handler of [c.script,c.profile,c.task,c.draft]){
 const error=await new Promise(resolve=>handler({authUser:{id:'other'},params:{id:'a'.repeat(24)},body:{userId:'owner',ideaId:'a'.repeat(24),length:'short'}},{},resolve));
 assert.equal(error.statusCode,404);
 }
});
