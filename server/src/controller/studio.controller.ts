import type {Request} from 'express';
import type * as studio from '../dao/studio.dao.js';
import {AppError} from '../utils/AppError.js';
import {apiResponse} from '../utils/apiResponse.js';
import {asyncHandler} from '../utils/asyncHandler.js';

export function field(value:unknown,max=500){
 if(typeof value!=='string'||!value.trim()||value.length>max||value.includes('\0')) throw new AppError(400,'Check the supplied text and length.');
 return value.trim();
}
export function id(value:unknown){
 if(typeof value!=='string'||!/^[a-f\d]{24}$/i.test(value)) throw new AppError(404,'Record not found.');
 return value;
}
export function endpoint(run:(userId:string,body:Record<string,unknown>,req:Request)=>Promise<unknown>,status=200){
 return asyncHandler(async(req,res)=>{
   const result=await run(req.authUser!.id,(req.body??{}) as Record<string,unknown>,req);
   if(result==null) throw new AppError(404,'Record not found.');
   res.status(status).json(apiResponse({message:status===202?'Queued.':'Success.',data:result}));
 });
}
export const createStudioController=({dao}:{dao:typeof studio})=>({
 list:endpoint(u=>dao.ideas(u,false)),
 generate:endpoint(u=>dao.ideas(u,true)),
 update:endpoint((u,b,r)=>{
   if(b.state!=='saved'&&b.state!=='dismissed') throw new AppError(400,'Choose save or dismiss.');
   return dao.changeIdea(u,id(r.params.id),b.state);
 }),
});
