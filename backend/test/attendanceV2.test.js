const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const axiosPath = require.resolve('axios');
const originalAxios = require(axiosPath);
let transport;
require.cache[axiosPath].exports = config => transport(config);
const client = require('../src/integrations/attendance/attendance-v2.client');
require.cache[axiosPath].exports = originalAxios;
const summary = Object.fromEntries(['presentDays','completedDays','incompleteDays','onSiteDays','workFromHomeDays','lateDays','earlyCheckoutDays','totalWorkingMinutes','totalWorkingHours'].map(key=>[key,0]));
const ref = '000000000000000000000001', remoteId = '000000000000000000000002';
function env() {process.env.EEP_ATTENDANCE_V2_ENABLED='true';process.env.NODE_ENV='development';process.env.ATTENDANCE_MANAGEMENT_ENABLED='true';process.env.ATTENDANCE_MANAGEMENT_API_BASE_URL='http://localhost:5001/api/v1/integration/employees';process.env.ATTENDANCE_API_KEY='synthetic-read';process.env.ATTENDANCE_MANAGEMENT_API_KEY='synthetic-write';}
test('canonical Gmail rules and independent capability gate',async()=>{
  assert.equal(client.canonical(' My.Name+eep@GMAIL.com '),'myname@gmail.com');
  assert.equal(client.canonical('my.name+eep@9xero.com'),'my.name+eep@9xero.com');
  assert.throws(()=>client.canonical('person@example.org'));
  delete process.env.EEP_ATTENDANCE_V2_ENABLED;
  await assert.rejects(client.capabilities(),/disabled/);
});
test('stable client validates identity envelopes, complete historical pages, deduplication and proof secrecy',async()=>{
  env();let calls=0;
  transport=async config=>{calls++;assert.equal(config.headers['x-api-key'],'synthetic-read');assert.equal(config.params.employeeRef,ref);assert.equal(config.params.email,undefined);return {data:{success:true,employeeRef:ref,attendanceIdentityId:remoteId,data:[{recordId:String(config.params.page),email:config.params.page===1?'retired@9xero.com':'new@gmail.com',date:`2026-12-0${config.params.page}`}],pagination:{totalPages:2}}};};
  const user={_id:ref,attendanceEmployeeId:remoteId};
  const result=await Promise.all([client.records(user,'history',{from:'2026-12-01',to:'2026-12-31'}),client.records(user,'history',{from:'2026-12-01',to:'2026-12-31'})]);
  assert.equal(calls,2);assert.equal(result[0].value.length,2);assert.equal(result[0].value[0].email,'retired@9xero.com');
  require('../src/utils/readCache').clearReadCaches();
  transport=async()=>({data:{success:true,employeeRef:ref,attendanceIdentityId:'000000000000000000000099',data:[],pagination:{totalPages:0}}});
  await assert.rejects(client.records(user,'today'),/different permanent identity/);
  transport=async config=>{assert.deepEqual(config.headers,{'x-management-api-key':'synthetic-write'});assert.equal(config.data.employeeId,remoteId);assert.equal(config.data.otp,'123456');return {data:{success:true,message:'verified',otp:'never expose'}};};
  assert.deepEqual(await client.proof(remoteId,'123456'),{success:true,verified:true,message:'Mailbox verified. Ask HR to confirm the replacement.'});
  transport=async()=>{throw { response:{status:429,headers:{'retry-after':'42'},data:{message:'Wait before requesting another proof'}} };};
  await assert.rejects(client.proof(remoteId),{statusCode:429,retryAfterSeconds:42,proofCooldown:true});
});
test('company range join is bounded, retains history provenance, and fails closed on partial data',async t=>{
  env();const attendance=require('../src/modules/attendance/attendance.service');let active=0,max=0,calls=0;
  t.mock.method(client,'reportingAvailable',async()=>false);
  t.mock.method(client,'records',async(user,operation,params)=>{calls++;active++;max=Math.max(max,active);assert.equal(operation,'history');await new Promise(r=>setTimeout(r,2));active--;return {value:[{recordId:String(user._id),email:'retired@gmail.com',date:params.from}]};});
  const users=Array.from({length:42},(_,i)=>({_id:String(i).padStart(24,'0'),attendanceEmployeeId:remoteId}));
  const started=performance.now();const rows=await attendance.dayRecords(users,'2026-12-01',Date.now()+120000,{from:'2026-12-01',to:'2026-12-31'});
  assert.equal(calls,42);assert.equal(max,2);assert.equal(rows.length,42);assert.equal(rows[0].email,'retired@gmail.com');
  console.log(JSON.stringify({benchmark:'42-employee monthly join, synthetic 2ms scoped latency',calls,maxConcurrent:max,durationMs:Math.round(performance.now()-started)}));
  t.mock.method(client,'records',async()=>{throw Error('synthetic upstream unavailable');});
  await assert.rejects(attendance.dayRecords(users,'2026-12-01',Date.now()+120000),/incomplete/);
});
test('final company reporting reads 42 mapped identities in one page and reuses it for repeated reads',async()=>{
  env();
  require('../src/utils/readCache').clearReadCaches();
  const attendance=require('../src/modules/attendance/attendance.service');
  const users=Array.from({length:42},(_,i)=>({_id:(i+1).toString(16).padStart(24,'0'),attendanceEmployeeId:(i+101).toString(16).padStart(24,'0')}));
  const scope={from:'2026-12-01',to:'2026-12-31'};
  const data=users.map((user,i)=>({recordId:String(i),employeeRef:user._id,attendanceIdentityId:user.attendanceEmployeeId,mappingStatus:'mapped',date:scope.from,email:'retired@gmail.com'}));
  let capabilities=0,reports=0;
  transport=async config=>{
    assert.equal(config.headers['x-api-key'],'synthetic-read');
    if(config.url.endsWith('/capabilities')) {
      capabilities++;
      return {data:{success:true,version:2,personalEmail:true,emailReplacement:true,bulkReporting:true,verificationStatus:true}};
    }
    reports++;
    assert.match(config.url,/\/reports\/history$/);
    return {data:{success:true,version:2,timezone:'Asia/Karachi',scope,retrievedAt:new Date().toISOString(),pageComplete:true,
      data,pagination:{page:1,limit:500,total:42,totalPages:1,hasMore:false}}};
  };
  const run=()=>attendance.dayRecords(users,scope.from,Date.now()+120000,scope);
  const rows=await run();
  assert.equal(rows.length,42);
  assert.equal(rows[0].email,'retired@gmail.com');
  assert.equal((await run()).cache.status,'hit');
  assert.equal(capabilities,1);
  assert.equal(reports,1);
  await assert.rejects(attendance.dayRecords([{...users[0],attendanceEmployeeId:remoteId}],scope.from,Date.now()+120000,scope),/conflicts with/);
});
test('bulk reporting restarts on changing pages and rejects a repeated incomplete result',async()=>{
  env();
  require('../src/utils/readCache').clearReadCaches();
  const scope={from:'2026-12-01',to:'2026-12-31'};
  const pages=[];
  transport=async config=>{
    const {page,limit}=config.params;
    pages.push(page);
    const data=Array.from({length:page===1?500:1},(_,i)=>({
      recordId:String(i),employeeRef:null,attendanceIdentityId:(page*500+i).toString(16).padStart(24,'0'),mappingStatus:'unmapped',
      date:scope.from,email:'old@9xero.com',
    }));
    return {data:{success:true,version:2,timezone:'Asia/Karachi',scope,retrievedAt:new Date().toISOString(),pageComplete:true,
      data,pagination:{page,limit,total:501,totalPages:2,hasMore:page===1}}};
  };
  await assert.rejects(client.report('history',scope),/changed or were incomplete/);
  assert.deepEqual(pages,[1,2,1,2]);
});

test('isolated v2 reviewed mapping, durable retry, replacement and lifecycle', {skip:!process.env.EEP_V2_TEST_URI}, async t=>{
  env();const uri=process.env.EEP_V2_TEST_URI;
  assert.match(uri,/^mongodb:\/\/127\.0\.0\.1:37029\/eep_v2_test_[a-z0-9]+\?replicaSet=eepidentity$/);
  await mongoose.connect(uri);t.after(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();});
  const User=require('../src/modules/users/user.model'), Operation=require('../src/modules/attendanceAccess/attendanceAccess.model');
  const service=require('../src/modules/attendanceAccess/attendance-v2.service');
  const actor=await User.create({name:'HR Fixture',email:'hr@example.invalid',role:'admin'});
  await require('../scripts/attendance-v2-index.cjs').run(User.collection,true);
  const user=await User.create({name:'Employee Fixture',email:'eep@example.invalid'});
  let remote={employeeId:remoteId,employeeRef:null,email:'fixture@gmail.com',status:'pending_approval',active:true,approved:false,verified:false,accessVersion:0,pendingEmail:null,pendingEmailExpiresAt:null};
  t.mock.method(client,'capabilities',async()=>({version:2,personalEmail:true,emailReplacement:true,verificationStatus:true}));
  t.mock.method(client,'directory',async()=>[structuredClone(remote)]);
  const stored=new Map();let fail=true, proof=false, sends=0;
  t.mock.method(client,'verification',async()=>({status:proof?'verified':'pending',canConfirm:proof,accessVersion:remote.accessVersion,reservedEmail:remote.pendingEmail}));
  t.mock.method(client,'mutate',async payload=>{
    sends++;
    if(stored.has(payload.requestId))return stored.get(payload.requestId);
    if(fail)throw Error('uncertain timeout');
    assert.equal(payload.employeeRef,String(user._id));
    if(payload.expectedVersion!==remote.accessVersion)throw new (require('../src/utils/ApiError'))(409,'stale');
    remote.employeeRef=payload.employeeRef;
    if(payload.action==='authorize'){remote.approved=true;remote.status='verification_pending';}
    if(payload.action==='replace-start'){remote.pendingEmail=payload.email;remote.pendingEmailExpiresAt=new Date(Date.now()+900000).toISOString();}
    if(payload.action==='replace-confirm'){if(!proof)throw new (require('../src/utils/ApiError'))(409,'proof required');remote.email=remote.pendingEmail;remote.pendingEmail=null;}
    if(payload.action==='deactivate'){remote.active=false;remote.pendingEmail=null;remote.status='inactive';}
    remote.accessVersion++;const result={outcome:'applied',email:remote.email,employee:structuredClone(remote)};stored.set(payload.requestId,result);return result;
  });
  const input={employeeId:String(user._id),attendanceEmployeeId:remoteId,action:'map',expectedVersion:0,requestId:'fixture-map-id',reason:'Reviewed synthetic identity'};
  await assert.rejects(service.create(input,{...actor.toObject(),role:'employee'}),/HR or CEO/);
  assert.equal((await service.create(input,actor)).state,'uncertain');
  assert.equal((await Operation.findById(input.requestId)).payload.employeeId,remoteId);
  fail=false;
  assert.equal((await service.execute(input.requestId,actor)).state,'completed');
  assert.equal((await User.findById(user._id)).attendanceEmployeeId,remoteId);
  const before=sends;await service.execute(input.requestId,actor);assert.equal(sends,before);
  const approve={employeeId:String(user._id),action:'authorize',email:'Fixture+tag@gmail.com',expectedVersion:1,requestId:'fixture-approve',reason:'Reviewed Gmail'};
  assert.equal((await service.create(approve,actor)).state,'completed');
  assert.equal((await service.roster()).rows.find(row=>row.employee.id===String(user._id)).attendance.verified,false);
  await assert.rejects(service.create({...approve,requestId:'fixture-stale',expectedVersion:0},actor),/review|version/i);
  const start={employeeId:String(user._id),action:'replace-start',email:'new.mail+tag@gmail.com',expectedVersion:2,requestId:'fixture-replace',reason:'Employee requested replacement'};
  assert.equal((await service.create(start,actor)).state,'completed');
  const confirm={employeeId:String(user._id),action:'replace-confirm',expectedVersion:3,requestId:'fixture-confirm-fail',reason:'Employee reports mailbox verified'};
  const ceo={...actor.toObject(),role:'superadmin'};
  await assert.rejects(service.verification(String(user._id),{role:'employee'}),/HR or CEO/);
  assert.equal((await service.verification(String(user._id),actor)).canConfirm,false);
  assert.equal((await service.verification(String(user._id),ceo)).status,'pending');
  await assert.rejects(service.create(confirm,actor),/Refresh verification/);
  assert.equal(await Operation.exists({_id:confirm.requestId}),null);
  proof=true;
  assert.equal((await service.create({...confirm,requestId:'fixture-confirm-ok'},actor)).state,'completed');
  assert.equal((await User.findById(user._id)).attendanceEmployeeId,remoteId);
  assert.equal((await User.findById(user._id)).attendanceIdentityEmail,'newmail@gmail.com');
  const departing=await User.findById(user._id);departing.status='inactive';await departing.save();
  const task=await mongoose.connection.transaction(session=>service.lifecycle(departing,actor,session));
  assert.equal((await service.execute(task,actor)).state,'completed');assert.equal(remote.active,false);
});
