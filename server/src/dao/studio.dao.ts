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
