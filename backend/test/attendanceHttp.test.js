const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const User = require('../src/modules/users/user.model');
const service = require('../src/modules/attendance/attendance.service');
process.env.JWT_SECRET = 'test-only-session-signing-secret';
process.env.CLIENT_URL = 'http://localhost:5173';
const {signAccessToken} = require('../src/utils/token');
const app = require('../src/app');
const actors = Object.fromEntries(['employee','admin','superadmin'].map((role,i)=>[role,{_id:new mongoose.Types.ObjectId(`00000000000000000000000${i+1}`),role,status:'active',sessionVersion:0,email:`${role}@9xero.com`} ]));
const byId = Object.fromEntries(Object.values(actors).map(a=>[String(a._id),a]));
function send(server, path, {role, method='GET'}={}) {
  const headers = { Origin:'http://localhost:5173' };
  if (role) headers.Cookie = `9xero_session=${signAccessToken(actors[role])}`;
  return new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port:server.address().port,path,method,headers},res=>{let data='';res.on('data',chunk=>{data+=chunk});res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,data}));});req.on('error',reject);req.end();});
}
test('authenticated attendance HTTP routes enforce self, admin, CEO and retired writes',async t=>{
  t.mock.method(User,'findById',id=>({select:async()=>byId[String(id)] || null}));
  let selfEmail;
  t.mock.method(service,'getMine',async actor=>{selfEmail=actor.email;return {summary:{},records:[]};});
  t.mock.method(service,'getEmployee',async()=>({summary:{},records:[]}));
  t.mock.method(service,'daily',async()=>({records:[],summary:{}}));
  t.mock.method(service,'report',async()=>({records:[]}));
  t.mock.method(service,'csv',()=> '"safe"');
  const server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});t.after(()=>new Promise(resolve=>server.close(resolve)));
  const target=String(actors.admin._id);
  assert.equal((await send(server,'/api/v1/attendance/me?month=2026-01')).status,401);
  assert.equal((await send(server,'/api/v1/attendance/me?month=2026-01',{role:'employee'})).status,200);
  assert.equal(selfEmail,actors.employee.email);
  assert.equal((await send(server,'/api/v1/attendance/me?month=2026-01&email=other%409xero.com',{role:'employee'})).status,400);
  assert.equal((await send(server,`/api/v1/attendance/employees/${target}?month=2026-01`,{role:'employee'})).status,403);
  for(const route of ['/daily?date=2026-01-01','/reports?from=2026-01-01&to=2026-01-01','/reports/export?from=2026-01-01&to=2026-01-01']) assert.equal((await send(server,`/api/v1/attendance${route}`,{role:'employee'})).status,403);
  for(const role of ['admin','superadmin']) {
    assert.equal((await send(server,`/api/v1/attendance/employees/${target}?month=2026-01`,{role})).status,200);
    assert.equal((await send(server,'/api/v1/attendance/daily?date=2026-01-01',{role})).status,200);
    const csv=await send(server,'/api/v1/attendance/reports/export?from=2026-01-01&to=2026-01-01',{role});assert.equal(csv.status,200);assert.match(csv.headers['content-type'],/text\/csv/);
  }
  for(const [path,method] of [['/api/v1/attendance','POST'],['/api/v1/attendance/000000000000000000000001','PATCH'],['/api/v1/attendance/000000000000000000000001/corrections','POST'],['/api/v1/attendance/corrections/000000000000000000000001/decision','PATCH']]) assert.equal((await send(server,path,{role:'admin',method})).status,404);
});
test('attendance access routes require an authenticated HR or CEO session',async t=>{
 const access=require('../src/modules/attendanceAccess/attendanceAccess.service');t.mock.method(User,'findById',id=>({select:async()=>byId[String(id)]||null}));t.mock.method(access,'roster',async()=>({rows:[]}));t.mock.method(access,'history',async()=>({operations:[],pagination:{}}));let actor;t.mock.method(access,'createManual',async(_body,person)=>{actor=person;return {state:'pending'};});
 const server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});t.after(()=>new Promise(resolve=>server.close(resolve)));
 assert.equal((await send(server,'/api/v1/attendance-access/')).status,401);
 for(const p of ['/api/v1/attendance-access/','/api/v1/attendance-access/history'])assert.equal((await send(server,p,{role:'employee'})).status,403);
 assert.equal((await send(server,'/api/v1/attendance-access/operations',{role:'employee',method:'POST'})).status,403);
 for(const role of ['admin','superadmin']){assert.equal((await send(server,'/api/v1/attendance-access/',{role})).status,200);assert.equal((await send(server,'/api/v1/attendance-access/operations',{role,method:'POST'})).status,200);assert.equal(actor.role,role);}
});
