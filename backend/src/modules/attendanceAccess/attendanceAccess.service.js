const mongoose=require('mongoose');
const User=require('../users/user.model');
const Operation=require('./attendanceAccess.model');
const client=require('../../integrations/attendance/attendance-management.client');
const ApiError=require('../../utils/ApiError');
const v=require('./attendanceAccess.validation');
const { company, attendanceIdentity, attendanceOwners } = require('../employees/employee.identity');
const normalize=email=>String(email||'').trim().toLowerCase();
const actorDTO=actor=>({userId:actor._id,name:actor.name,email:actor.email,role:actor.role});
const openStates=['pending','uncertain'];
const safeOperation=op=>({id:op._id,employee:String(op.employee),email:op.email,actor:op.actor,action:op.action,source:op.source,reason:op.reason,expectedVersion:op.expectedVersion,state:op.state,before:op.before,result:op.result,message:op.message,attempts:op.attempts,lastRetriedBy:op.lastRetriedBy,createdAt:op.createdAt,updatedAt:op.updatedAt});
function classify(user,remote){
 if (user.attendanceIdentityConflict) return 'identity_review';
 const identity = attendanceIdentity(user);
 if (identity.status !== 'linked') return identity.status;
 if(!remote)return 'not_registered';
 return remote.status;
}
function allowed(user,remote,action){
 const status=classify(user,remote);
 if(['unlinked','identity_review','pending_integration'].includes(status))return false;
 if(['approve','renew','activate'].includes(action)&&user.status!=='active')return false;
 if(action==='approve')return status==='not_registered'||(status==='pending_approval'&&remote?.active===true);
 if(action==='renew')return status==='revoked';
 if(action==='activate')return status==='inactive'&&remote?.approved===true;
 if(action==='deactivate')return remote?.active===true;
 if(action==='revoke')return !!remote&&remote.status!=='revoked';
 return false;
}
async function roster(){
 if (require('../../integrations/attendance/attendance-v2.client').enabled()) return require('./attendance-v2.service').roster();
 client.config();
 const users=await User.find({}).select('name email employeeId department designation picture status role attendanceIdentityEmail attendanceIdentityReviewRequired attendanceIdentityReviewedAt identityManaged').sort({name:1,_id:1}).limit(501).lean();
 if(users.length>500)throw new ApiError(503,'Attendance access directory exceeds the supported review limit');
 const emails=[...new Set(users.map(u=>attendanceIdentity(u).email).filter(company))];
 const counts=new Map();for(const u of users){const email=attendanceIdentity(u).email;counts.set(email,(counts.get(email)||0)+1);}
 const remote=await client.statuses(emails);
 const pending=await Operation.find({state:{$in:openStates}}).select('employee state action source').sort({createdAt:-1}).lean();
 const rows=users.map(u=>{const email=attendanceIdentity(u).email,access=attendanceIdentity(u).status==='linked'&&counts.get(email)===1?(remote.get(email)||null):null,status=classify({...u,attendanceIdentityConflict:counts.get(email)>1},access);return {employee:{id:String(u._id),name:u.name,email:u.email,department:u.department||null,designation:u.designation||null,picture:u.picture||null,status:u.status,role:u.role},attendance:access,status,eligible:status!=='identity_review'&&allowed(u,access,'approve'),pending:pending.filter(p=>String(p.employee)===String(u._id)).map(p=>({id:p._id,state:p.state,action:p.action,source:p.source}))};});
 return {rows,retrievedAt:new Date().toISOString()};
}
async function createManual(input,actor){
 if (require('../../integrations/attendance/attendance-v2.client').enabled()) return require('./attendance-v2.service').create({ ...input, action: input.action === 'approve' ? 'authorize' : input.action }, actor);
 v.fields(input,['employeeId','action','expectedVersion','reason','requestId']);const employeeId=v.id(input.employeeId),action=v.action(input.action),version=v.version(input.expectedVersion),reason=v.reason(input.reason),requestId=v.operationId(input.requestId);
 const existing=await Operation.findById(requestId).lean();
 if(existing){if(String(existing.employee)!==employeeId||existing.action!==action||existing.reason!==reason||existing.expectedVersion!==version||String(existing.actor.userId)!==String(actor._id)||existing.source!=='manual')throw new ApiError(409,'Request ID is already associated with a different decision');return execute(requestId,actor);}
 client.config();const target=await User.findById(employeeId).lean();if(!target)throw new ApiError(404,'Employee not found');const email=attendanceIdentity(target).email;if(!company(email))throw new ApiError(422,'Attendance identity is not linked');
 const escaped=email.replace(/[.*+?^${}()|[\]\\]/g, c => String.fromCharCode(92)+c);
 const pattern = { $regex: '^' + escaped + '$', $options: 'i' };
 const matches = await User.countDocuments({ $or: [
   { attendanceIdentityEmail: pattern },
   { email: pattern, attendanceIdentityEmail: null, identityManaged: { $ne: true } },
 ] });
 if (matches !== 1) throw new ApiError(409, 'Attendance identity is ambiguous; review employee accounts');
 const statuses=await client.statuses([email]),remote=statuses.get(email)||null;
 if((remote?.accessVersion??0)!==version)throw new ApiError(409,'Attendance access changed; refresh and review the employee again');
 if(!allowed(target,remote,action))throw new ApiError(409,'This action is not available for the current employee and attendance status');
 const payload={email,expectedVersion:version,requestId,reason,actor:String(actor.email||actor._id)};
 if(action==='renew')payload.renewRevoked=true;
 if(!['approve','renew'].includes(action))payload.action=action;
 try{await mongoose.connection.transaction(async session=>{
   const user=await User.findById(employeeId).session(session);if(!user||attendanceIdentity(user).email!==email||!allowed(user,remote,action))throw new ApiError(409,'Employee identity or eligibility changed; review again');
   if(await Operation.exists({employee:user._id,state:{$in:openStates}}).session(session))throw new ApiError(409,'A prior attendance access operation must be resolved first');
   user.attendanceIdentityEmail=user.attendanceIdentityEmail||email;user.attendanceAccessRevision=(user.attendanceAccessRevision||0)+1;await user.save({session});
   await Operation.create([{_id:requestId,employee:user._id,email,actor:actorDTO(actor),action,source:'manual',reason,expectedVersion:version,before:remote,payload,state:'pending'}],{session});
 });}catch(e){if(e.code===11000)throw new ApiError(409,'Request ID already exists; refresh operation history');throw e;}
 return execute(requestId,actor);
}
async function execute(id,actor){
 v.operationId(id);let op=await Operation.findById(id);if(!op)throw new ApiError(404,'Operation not found');
 if (op.contract === 2) return require('./attendance-v2.service').execute(id, actor);
 if(!openStates.includes(op.state))return safeOperation(op);
 op.lastRetriedBy=actorDTO(actor);
 if(op.source==='lifecycle'){
   const other=await Operation.exists({employee:op.employee,_id:{$ne:op._id},state:{$in:openStates},source:'manual'});
   if(other){op.message='Resolve earlier manual access operations before retrying deactivation';await op.save();return safeOperation(op);}
   if(!op.payload){
     if(!company(op.email)){op.state='review';op.message='Attendance identity is not linked; review manually';await op.save();return safeOperation(op);}
     try{const statuses=await client.statuses([op.email]),remote=statuses.get(op.email)||null;
       const owners = await User.find(attendanceOwners(op.email)).select('_id').limit(2).lean();
       if (owners.length !== 1 || String(owners[0]._id) !== String(op.employee)) {
         op.state = 'review'; op.message = 'Attendance ownership requires review'; await op.save(); return safeOperation(op);
       }
       if(!remote||!remote.active){op.before=remote;op.result={outcome:remote?'already_inactive':'not_registered',employee:remote};op.state='completed';op.message=null;await op.save();return safeOperation(op);}
       const payload={email:op.email,action:'deactivate',expectedVersion:remote.accessVersion,requestId:op._id,reason:op.reason,actor:String(op.actor.email||op.actor.userId)};
       op=await Operation.findOneAndUpdate({_id:op._id,payload:null,state:'pending'},{$set:{before:remote,expectedVersion:remote.accessVersion,payload}},{new:true})||await Operation.findById(op._id);
     }catch(e){op.message='Attendance access deactivation is pending; retry when the service is available';await op.save();return safeOperation(op);}
   }
 }
 if(!op.payload){op.state='review';op.message='Operation requires administrator review';await op.save();return safeOperation(op);}
 const endpoint=['approve','renew'].includes(op.action)?['POST','/approve']:['PATCH','/status'];
 try{
   const response=await client.request(endpoint[0],endpoint[1],op.payload);const result=response.results?.[0];
   if(!result||result.email!==op.email||typeof result.outcome!=='string'||!client.validEmployee(result.employee??null,op.email))throw new ApiError(502,'Invalid attendance management response');
   const success=['approved','already_approved','activated','deactivated','revoked'].includes(result.outcome);
   op.result={email:result.email,outcome:result.outcome,employee:client.sanitizeEmployee(result.employee)};op.state=success?'completed':result.outcome==='conflict'?'conflict':'failed';op.message=success?null:'Review the current attendance status before a new decision';op.attempts+=1;await op.save();
 }catch(e){op.attempts+=1;op.state=e.statusCode===409?'conflict':'uncertain';op.message=op.state==='conflict'?'Attendance access changed; refresh and review before a new decision':'Outcome is uncertain. Retry this same operation to reconcile.';await op.save();}
 if(op.source==='manual' && !openStates.includes(op.state)) {
   // A local deactivation may have raced this request. Resolve the original
   // request first, then promptly attempt any durable deactivation intent.
   try {
     const pending=await Operation.find({employee:op.employee,source:'lifecycle',state:{$in:openStates}}).sort({createdAt:1}).limit(20).lean();
     for(const lifecycle of pending){const followup=await execute(lifecycle._id,actor);if(followup.state!=='completed')break;}
   } catch { /* The durable pending operation remains visible for retry. */ }
 }
 return safeOperation(op);
}
async function createLifecycle(user,actor,session){
 if (user.attendanceEmployeeId || require('../../integrations/attendance/attendance-v2.client').enabled()) return require('./attendance-v2.service').lifecycle(user,actor,session);
 const {randomUUID}=require('crypto');const email=attendanceIdentity(user).email;
 if (!email) return null;
 const [op]=await Operation.create([{_id:`eep-deactivate-${randomUUID()}`,employee:user._id,email,actor:actorDTO(actor),action:'deactivate',source:'lifecycle',reason:'EEP employee account deactivated',state:'pending'}],{session});return op._id;
}
async function history(query){const page=Number(query.page||1),limit=Number(query.limit||20);if(!Number.isInteger(page)||page<1||!Number.isInteger(limit)||limit<1||limit>100)throw new ApiError(400,'Invalid pagination');const filter={};if(query.employeeId)filter.employee=v.id(query.employeeId);const [items,total]=await Promise.all([Operation.find(filter).sort({createdAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).lean(),Operation.countDocuments(filter)]);return {operations:items.map(safeOperation),pagination:{page,limit,total,totalPages:Math.ceil(total/limit)}};}
async function bulk(input,actor){v.fields(input,['items','reason','requestId']);const reason=v.reason(input.reason),requestId=v.operationId(input.requestId);if(requestId.length>120)throw new ApiError(400,'Bulk request ID is too long');if(!Array.isArray(input.items)||!input.items.length||input.items.length>20)throw new ApiError(400,'Select between 1 and 20 employees per batch');const seen=new Set(),results=[];for(let i=0;i<input.items.length;i++){const item=input.items[i];try{v.fields(item,['employeeId','expectedVersion']);v.id(item.employeeId);v.version(item.expectedVersion);if(seen.has(item.employeeId))throw new ApiError(400,'Duplicate employee');seen.add(item.employeeId);const result=await createManual({employeeId:item.employeeId,expectedVersion:item.expectedVersion,action:'approve',reason,requestId:`${requestId}:${i}`},actor);results.push({employeeId:item.employeeId,operation:result});}catch(e){results.push({employeeId:item?.employeeId||null,error:e.isOperational?e.message:'Operation failed',status:e.statusCode||500});}}return {results};}
module.exports={roster,createManual,execute,createLifecycle,history,bulk,classify,allowed,safeOperation,company};
