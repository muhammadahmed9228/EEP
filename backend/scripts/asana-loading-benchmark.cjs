// Read-only live Asana benchmark. Uses PAT owner; never opens MongoDB or refreshes OAuth.
const fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const axios=require('axios');const env=require('dotenv').parse(fs.readFileSync(path.join(__dirname,'../.env')));
const {clearReadCaches}=require('../src/utils/readCache');
async function main(){
 if(!env.ASANA_ACCESS_TOKEN||!env.ASANA_WORKSPACE_GID)throw Error('Live PAT/workspace unavailable');
 process.env.ASANA_BASE_URL='https://app.asana.com/api/1.0';process.env.ASANA_WORKSPACE_GID=env.ASANA_WORKSPACE_GID;
 const token=require('../src/integrations/asana/asana.token');token.getAccessToken=async()=>env.ASANA_ACCESS_TOKEN;
 const me=await axios.get('https://app.asana.com/api/1.0/users/me',{headers:{Authorization:'Bearer '+env.ASANA_ACCESS_TOKEN},params:{opt_fields:'gid'},timeout:20000});
 const clientModule=require('../src/integrations/asana/asana.tasks.client');
 const originalCreate=axios.create;const calls=[];
 axios.create=(...args)=>{const client=originalCreate(...args),get=client.get.bind(client);client.get=async(...input)=>{const start=performance.now();try{return await get(...input);}finally{calls.push(performance.now()-start);}};return client;};
 const calculate=require('../src/modules/asanaStats/asanaStats.service').calculateStats;
 const month=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit'}).format(new Date());
 const runs=[];let snapshot;
 for(const phase of ['cold','warm']){if(phase==='cold')clearReadCaches();const count=calls.length,start=performance.now();snapshot=await clientModule.getAssignedTasks(env.ASANA_WORKSPACE_GID,me.data.data.gid);const loaded=performance.now(),result=calculate(snapshot,month);runs.push({phase,totalMs:Math.round(performance.now()-start),taskLoadMs:Math.round(loaded-start),calculationMs:Math.round(performance.now()-loaded),upstreamRequests:calls.length-count,upstreamMs:Math.round(calls.slice(count).reduce((a,b)=>a+b,0)),visibleTasks:snapshot.length,monthlyTasks:result.summary.total});}
 const fixedNow=new Date('2026-12-22T12:00:00Z');const synthetic=Array.from({length:1900},(_,i)=>({gid:String(i),name:'Fixture',completed:true,completed_at:'2026-12-15T12:00:00Z',due_at:'2026-12-15T13:00:00Z'}));
 const start=performance.now();let result;for(let i=0;i<30;i++)result=calculate(synthetic,'2026-12',{now:fixedNow});
 const output={liveUpstream:true,scope:'PAT owner only; task client and calculation, excludes browser, EEP auth and MongoDB',runs,syntheticCalculation:{tasks:1900,iterations:30,totalMs:Math.round(performance.now()-start),summary:result.summary}};
 fs.mkdirSync(path.dirname(path.resolve(process.argv[2])),{recursive:true});fs.writeFileSync(process.argv[2],JSON.stringify(output,null,2));console.log(JSON.stringify(output));
}
main().catch(error=>{console.error(JSON.stringify({failed:true,status:error.response?.status??null,code:error.code||null,message:error.isOperational?error.message:'Read-only benchmark failed'}));process.exitCode=1;});
