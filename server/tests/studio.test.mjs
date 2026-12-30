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
