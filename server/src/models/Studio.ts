import {Schema,model} from 'mongoose';

export const owner = {type:Schema.Types.ObjectId, required:true, ref:'User'} as const;
export const source = new Schema({
 type:{type:String,required:true},id:{type:String,required:true},videoId:{type:String,required:true},text:{type:String,required:true}
},{_id:false});
const idea = new Schema({
 userId:owner,title:String,need:String,angle:String,evidence:[source],hypothesis:Boolean,
 rank:Number,count:Number,coverage:String,state:{type:String,default:'new'},sourceHash:String,expiresAt:Date
},{timestamps:true});
idea.index({userId:1,createdAt:-1});
idea.index({userId:1,sourceHash:1,rank:1},{unique:true});
export const Idea=model('Idea',idea);

const style=new Schema({userId:owner,fields:{type:Map,of:String},sourceVideoIds:[String],expiresAt:Date,sourceHash:String},{timestamps:true});
style.index({userId:1},{unique:true});
export const Style=model('StyleProfile',style);
const script=new Schema({userId:owner,ideaId:Schema.Types.ObjectId,title:String,content:String,evidence:[source],expiresAt:Date,status:{type:String,default:'draft'},sourceHash:String},{timestamps:true});
script.index({userId:1,updatedAt:-1});
script.index({userId:1,sourceHash:1},{unique:true});
export const Script=model('Script',script);
const task=new Schema({userId:owner,feature:String,input:Schema.Types.Mixed,result:Schema.Types.Mixed,status:{type:String,default:'queued'},message:String,expiresAt:Date},{timestamps:true});
task.index({userId:1,createdAt:-1});
task.index({expiresAt:1},{expireAfterSeconds:0});
export const Task=model('StudioTask',task);
