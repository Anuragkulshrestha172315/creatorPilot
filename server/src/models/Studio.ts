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
