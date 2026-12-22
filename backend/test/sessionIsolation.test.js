const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
function fixture(){
 let request,success,failure,storage,invalidations=0,clears=0;
 const api={get(){},interceptors:{request:{use(fn){request=fn;}},response:{use(ok,fail){success=ok;failure=fail;}}}};
 let source=fs.readFileSync(require('node:path').join(__dirname,'../../frontend/src/shared/services/api.js'),'utf8').replace(/^import .*;$/mg,'').replace(/export default api;/,'').replace(/export const /g,'const ').replace('import.meta.env.VITE_API_BASE_URL',"'/api'");
 const context={axios:{create:()=>api},createReadStore:()=>({clear(){clears++;}}),readKey:()=>'',window:{addEventListener(_event,fn){storage=fn;}},localStorage:{setItem(){}},Promise,Date,Math,JSON};
 vm.runInNewContext(source+';onSessionInvalidated(()=>invalidated());', {...context,invalidated:()=>invalidations++});
 return {request,success,failure,storage,get invalidations(){return invalidations;},get clears(){return clears;}};
}
test('old 401 and old success cannot affect a newly signed-in session',async()=>{
 const f=fixture(),old=f.request({url:'/dashboard',method:'get'}),login=f.request({url:'/auth/login',method:'post'});
 f.success({config:login,data:{data:{user:{id:'new',role:'employee'}}}});
 await assert.rejects(f.failure({config:old,response:{status:401}}),e=>e.staleSession===true);
 await assert.rejects(f.success({config:old,data:{data:{}}}),e=>e.staleSession===true);
 assert.equal(f.invalidations,0);
});
test('current 401 invalidates, while 403, network errors and invalid password do not',async()=>{
 for(const [status,url,expected] of [[401,'/dashboard',1],[403,'/dashboard',0],[null,'/dashboard',0],[401,'/auth/login',0]]){
 const f=fixture(), config=f.request({url,method:'get'});
 await assert.rejects(f.failure({config,response:status?{status}:undefined}),e=>e.status===status);
 assert.equal(f.invalidations,expected);
 }
});
test('same-origin logout event invalidates local session; unrelated storage does not',()=>{
 const f=fixture();f.storage({key:'unrelated'});assert.equal(f.invalidations,0);f.storage({key:'eep-session-event'});assert.equal(f.invalidations,1);
});

test('location adapter preserves separate points, zero accuracy and historical missing fields',()=>{
 const {records}=require('../src/integrations/attendance/attendance.client');
 const input={recordId:'fixture',email:'fixture@example.invalid',date:'2026-12-01',location:'24.123456,67.123456',checkOutLocation:'24.654321,67.654321',locationAccuracyMeters:0,checkOutAccuracyMeters:12,checkInAt:'2026-12-01T05:00:00Z',checkOutAt:'2026-12-01T13:00:00Z'};
 const [record]=records({data:[input]});
 assert.equal(record.location,input.location);assert.equal(record.checkOutLocation,input.checkOutLocation);assert.equal(record.locationAccuracyMeters,0);
 const [old]=records({data:[{recordId:'old',email:input.email,date:input.date}]});assert.equal(old.location,null);assert.equal(old.checkOutLocation,null);
});

test('independent browser contexts do not share identities or invalidation; logout rejects in-flight success',async()=>{
 const a=fixture(),b=fixture(); const old=a.request({url:'/attendance/me',method:'get'});
 a.storage({key:'eep-session-event'}); assert.equal(a.invalidations,1);assert.equal(b.invalidations,0);
 await assert.rejects(a.success({config:old,data:{data:{private:'old'}}}),e=>e.staleSession===true);
 const config=b.request({url:'/attendance/me',method:'get'});assert.equal(b.success({config,data:{data:{own:true}}}).data.data.own,true);
});
