const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 _id:{type:String,required:true},employee:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},email:{type:String,required:true},
 actor:{userId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},name:String,email:String,role:String},
 contract:{type:Number,default:1},intent:String,
 action:{type:String,enum:['approve','authorize','map','replace-start','replace-confirm','renew','activate','deactivate','revoke'],required:true},source:{type:String,enum:['manual','lifecycle'],required:true},
 reason:{type:String,required:true,maxlength:500},expectedVersion:{type:Number,default:null},before:{type:mongoose.Schema.Types.Mixed,default:null},payload:{type:mongoose.Schema.Types.Mixed,default:null},
 lastRetriedBy:{userId:{type:mongoose.Schema.Types.ObjectId,ref:'User'},name:String,email:String,role:String},
 state:{type:String,enum:['pending','uncertain','completed','conflict','failed','review'],default:'pending'},result:{type:mongoose.Schema.Types.Mixed,default:null},message:{type:String,default:null},attempts:{type:Number,default:0},
},{timestamps:true,versionKey:false});
schema.index({state:1,createdAt:-1});
module.exports=mongoose.model('AttendanceAccessOperation',schema);
