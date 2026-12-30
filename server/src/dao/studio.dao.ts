import {createHash} from 'node:crypto';
import {Idea} from '../models/Studio.js';
import {ChannelModel} from '../models/Channel.js';
import {VideoModel} from '../models/Video.js';
import {CommentModel} from '../models/Comment.js';
import {CommentImportModel} from '../models/CommentImport.js';
import {InsightModel} from '../models/Insight.js';
import {AppError} from '../utils/AppError.js';

export const month=30*86400000;
export const fresh=()=>({$gt:new Date(Date.now()-month)});
export const visible=()=>({expiresAt:{$gt:new Date()}});
export const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const transcriptFilter=()=>({$or:[{'transcript.source':'manual' as const},{'transcript.updatedAt':fresh()}]});
export async function research(userId:string){
 const channel=await ChannelModel.findOne({userId,fetchedAt:fresh()}).lean();
 if(!channel?.fetchedAt) throw new AppError(409,'Connect or refresh your channel first.');
 const videos=await VideoModel.find({userId,hasTranscript:true,...transcriptFilter()},'videoId transcript').sort({videoId:1}).lean();
 const imports=await CommentImportModel.find({userId,fetchedAt:fresh()},'videoId fetchedAt').lean();
 const insights=await InsightModel.find({userId,status:'completed',videoId:{$in:imports.map(x=>x.videoId)}}).sort({videoId:1}).lean();
 const ids=insights.flatMap(x=>x.items.flatMap(i=>i.supportingCommentIds));
 const comments=await CommentModel.find({userId,commentId:{$in:ids}},'videoId commentId text').lean();
 const lookup=new Map(comments.map(c=>[c.videoId+'/'+c.commentId,c.text]));
 const expiresAt=new Date(month+Math.min(+channel.fetchedAt,...imports.map(i=>+i.fetchedAt!),...videos.filter(v=>v.transcript?.source==='youtube').map(v=>+v.transcript!.updatedAt)));
 const sourceHash=hash(['ideas-v1',insights.map(i=>[i._id,i.sourceVersion]),videos.map(v=>[v.videoId,v.transcript?.updatedAt])]);
 const corpus=videos.map(v=>v.transcript!.text.toLowerCase());
 const candidates=insights.flatMap(i=>i.items.map((item,index)=>{
   const proof=[...new Set(item.supportingCommentIds)].flatMap(id=>{
     const text=lookup.get(i.videoId+'/'+id);
     return text?[{type:'comment',id,videoId:i.videoId,text:text.slice(0,500)}]:[];
   });
   const match=corpus.length && (item.answeredInTranscript || corpus.some(t=>t.includes(item.title.toLowerCase().replace(/\?$/,''))));
   const gap=item.kind==='question' && !match && corpus.length>0;
   const coverage=corpus.length ? (gap?'Not found in your collected content':'')+' · '+corpus.length+' transcripts checked' : 'No transcripts collected · coverage unknown';
   return {userId,title:item.title,need:item.summary || item.title,angle:item.kind==='question'?'Answer the question with a worked example and common pitfalls.':'Demonstrate the process step by step, then compare the results.',
    evidence:[{type:'insight',id:i._id+'-'+index,videoId:i.videoId,text:item.title},...proof],
    hypothesis:item.inference || !proof.length,count:proof.length,coverage,sourceHash,expiresAt,gap};
 }));
 return {sourceHash,candidates};
}
export function rankIdeas<T extends {count:number,hypothesis:boolean}>(items:T[]){
 return [...items].sort((a,b)=>Number(a.hypothesis)-Number(b.hypothesis)||b.count-a.count).slice(0,10).map((item,i)=>({...item,rank:i+1}));
}
export async function ideas(userId:string,generate:boolean){
 const {sourceHash,candidates}=await research(userId);
 const ranked=rankIdeas(candidates);
 if(generate && !ranked.length) throw new AppError(409,'Analyze a video with comments first.');
 const filter={userId,sourceHash,...visible()};
 if(generate && await Idea.countDocuments(filter)!==ranked.length){
   await Idea.bulkWrite(ranked.map(item=>({updateOne:{filter:{userId,sourceHash,rank:item.rank},update:{$set:item},upsert:true}})));
 }
 return {questions:candidates.filter(x=>x.gap).map(x=>({title:x.title,coverage:x.coverage,videoId:x.evidence[0].videoId})),
 ideas:await Idea.find({userId,...visible(),$or:[{sourceHash,state:{$ne:'dismissed'}},{state:'saved'}]}).sort({rank:1}).lean()};
}
export const changeIdea=(userId:string,_id:string,state:string)=>Idea.findOneAndUpdate({userId,_id,...visible()},{state},{new:true}).lean();

import mongoose from 'mongoose';
import {Script,Style,Task} from '../models/Studio.js';
import {fields,lengths,type Generate} from '../services/writing.service.js';
export const profile=async(userId:string)=>({
 profile:await Style.findOne({userId,...visible()}).lean(),
 videos:await VideoModel.find({userId,hasTranscript:true,...transcriptFilter()},'videoId snippet.title').limit(50).lean()
});
export const manualExpiry=new Date('9999-01-01');
export const saveStyle=async(userId:string,values:Record<string,string>)=>Style.findOneAndUpdate({userId},{$set:{fields:values,sourceHash:hash(values)},$setOnInsert:{expiresAt:manualExpiry}},{upsert:true,new:true});
export const removeStyle=async(userId:string)=>Style.deleteOne({userId});
export const scripts=(userId:string)=>Script.find({userId,...visible()},'title updatedAt ideaId').sort({updatedAt:-1}).lean();
export const script=(userId:string,_id:string)=>Script.findOne({userId,_id,...visible()}).lean();
export const removeScript=async(userId:string,_id:string)=>Script.findOneAndDelete({userId,_id}).lean();
export const saveScript=(userId:string,_id:string,content:string)=>Script.findOneAndUpdate({userId,_id,...visible()},{content,status:'edited'},{new:true}).lean();
export const newTask=async(userId:string,feature:string,input:unknown)=>Task.create({userId,feature,input,expiresAt:new Date(Date.now()+3600000)});
export const task=(userId:string,_id:string)=>Task.findOne({userId,_id,...visible()},'-input').lean();
export const failTask=(userId:string,_id:string,message:string)=>Task.updateOne({userId,_id,status:{$ne:'completed'}},{$set:{status:'failed',message},$unset:{input:1}});
export async function processTask(userId:string,_id:string,model:string,generate:Generate){
 const filter={userId,_id,...visible(),status:{$in:['queued','running']}};
 const job=await Task.findOneAndUpdate(filter,{status:'running'},{new:true}).lean();
 if(!job)return;
 const input=job.input;
 async function complete(write:(s:mongoose.ClientSession)=>Promise<unknown>){
  await mongoose.connection.transaction(async session=>{
    const locked=await Task.updateOne(filter,{$set:{status:'completed'},$unset:{input:1}},{session});
    if(!locked.matchedCount)return;
    const result=await write(session);
    await Task.updateOne({userId,_id},{result},{session});
  });
 }
 if(job.feature==='style'){
   const rows=await VideoModel.find({userId,videoId:{$in:input.videoIds},hasTranscript:true,...transcriptFilter()},'videoId transcript').sort({videoId:1}).lean();
   if(rows.length!==input.videoIds.length) throw new AppError(404,'Transcript unavailable.');
   const samples=[input.text,...rows.map(v=>v.transcript!.text.slice(0,4000))];
   const sourceHash=hash(['style1',model,samples]);
   if(await Style.exists({userId,sourceHash,...visible()}))return complete(async()=>({cached:true}));
   const values=await generate('Describe the writing style in the samples. Keep each field under 500 characters.',{samples},fields,500);
   const expiresAt=new Date(Math.min(+manualExpiry,...rows.filter(v=>v.transcript?.source==='youtube').map(v=>+v.transcript!.updatedAt+month)));
   return complete(async session=>{
     await Style.updateOne({userId},{fields:values,sourceVideoIds:input.videoIds,expiresAt,sourceHash},{session,upsert:true});
     return {saved:true};
   });
 }
 const idea=await Idea.findOne({userId,_id:input.ideaId,state:'saved',...visible()}).lean();
 if(!idea)throw new AppError(404,'Saved idea not found.');
 const style=await Style.findOne({userId,...visible()}).lean();
 const cap=lengths[input.length as keyof typeof lengths];
 const sourceHash=hash(['script1',model,idea._id,style?.fields,cap,input.regenerate?_id:null]);
 const cached=await Script.findOne({userId,sourceHash,...visible()}).lean();
 if(cached)return complete(async()=>({scriptId:cached._id}));
 const draft=await generate('Write a complete video script under '+(cap-120)+' characters total. Mark factual claims for verification.',{
   title:idea.title,need:idea.need,angle:idea.angle,sources:idea.evidence.slice(0,12).map(s=>s.text),style:style?.fields??'clear and conversational'
 },['title','hook','outline','sections','closing'],cap);
 const content=['hook','outline','sections','closing'].map(k=>k.toUpperCase()+'\n'+draft[k]).join('\n\n');
 if(content.length>cap||draft.title.length>300)throw new AppError(502,'Draft exceeded the length limit. Retry.');
 return complete(async session=>{
   const record=await Script.findOneAndUpdate({userId,sourceHash},{$setOnInsert:{ideaId:idea._id,title:draft.title,content,evidence:idea.evidence,expiresAt:new Date(Math.min(+idea.expiresAt!,+(style?.expiresAt??manualExpiry))) }},{upsert:true,new:true,session});
   return {scriptId:record._id};
 });
}
export const savedIdea=(userId:string,_id:string)=>Idea.exists({userId,_id,state:'saved',...visible()});
