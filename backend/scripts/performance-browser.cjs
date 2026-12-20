// Synthetic browser benchmark. No real API or database calls. Run with build-directory and output-json arguments.
// Fixture response delays: goals 80ms, attendance 250ms, Asana 900ms, WES 1400ms.
const express=require('express'),{spawn}=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');const app=express(),tmp=os.tmpdir(),out=path.resolve('..','docs','attendance','screenshots');let root=path.resolve(process.argv[2]);const staff=Array.from({length:18},(_,i)=>({id:String(i+1).padStart(24,'0'),name:['Alex Morgan','Sam Rivera','Jordan Lee','Taylor Chen','Jamie Patel','Casey Brooks','Avery Khan','Morgan Reed','Drew James','Riley Shah','Skyler Adams','Robin Blake','Cameron Wells','Emery Stone','Parker Scott','Rowan Ellis','Harper Mason','Finley West'][i],email:`person${i+1}@9xero.com`,department:['Engineering','Design','Operations'][i%3],designation:['Engineer','Designer','Specialist'][i%3],status:'active',picture:i===0?'/broken-profile.png':null}));const rec=(e,i)=>({recordId:String(i),email:e.email,date:'2026-12-15',checkInTime:'10:15:00',checkOutTime:i%2?'18:05:00':null,attendanceStatus:i%2?'Checked Out':'Checked In',workStatus:i%3?'On-site':'Work-from-home',isLate:i%3?'No':'Yes',offTime:'No',totalWorkingMinutes:i%2?470:0});const entries=staff.map((e,i)=>({employee:e,date:'2026-12-15',record:i<7?rec(e,i):null,identityStatus:i<7?'matched':'no_record'}));const summary={presentDays:4,completedDays:3,incompleteDays:1,onSiteDays:3,workFromHomeDays:1,lateDays:1,earlyCheckoutDays:0,totalWorkingMinutes:1440,totalWorkingHours:24};let fixtureRole='employee';const ok=data=>({success:true,data});let failureMode=''; app.get('/fixture-control',(req,res)=>{failureMode=req.query.fail||'';res.json({ok:true});}); const responsive = process.argv.includes('--responsive');
let v2 = false, emptyMode = '', slowMode = '';
if (responsive) {
 app.get('/responsive-state', (req,res)=>{v2=req.query.v2==='true';emptyMode=req.query.empty||'';slowMode=req.query.slow||'';failureMode=req.query.fail||'';res.json({ok:true});});
 app.get('/api/v1/attendance-access', (req,res,next)=>{
   if(!v2)return next();
   const rows=staff.map(employee=>({employee,status:'not_registered',eligible:true,attendance:null,pending:[]}));
   res.json(ok({capabilities:{version:2,personalEmail:true,emailReplacement:true,verificationStatus:true},rows,identities:[],retrievedAt:new Date().toISOString()}));
 });
 app.get('/api/v1/goal-library', (req,res,next)=>emptyMode==='goal-library'?res.json(ok({goals:[],pagination:{page:1,limit:10,total:0,totalPages:0}})):next());
 app.get('/api/v1/asana-stats/me', (req,res)=>res.json(ok({employee:staff[0],month:req.query.month||'2026-12',
   summary:{total:1,completed:1,onTime:1,onTimePct:100,delayed:0,pending:0,overdue:0,completedLate:0,unknown:0,withoutDeadline:0},
   tasks:[{gid:'1',name:'Review detailed monthly performance and approval summary',dueDate:'2026-12-20',status:'on_time',completedAt:'2026-12-19',url:'https://app.asana.com/0/1'}],
   noDeadlineTasks:[],source:'asana_live',report:{timezone:'Asia/Karachi'},calculatedAt:new Date().toISOString()})));
 app.get('/api/v1/audit',(req,res)=>res.json(ok({logs:[{id:'audit-1',action:'UPDATE',actor:{name:'HR Example',email:'hr@example.invalid',role:'admin'},target:{id:staff[0].id,label:staff[0].name,email:staff[0].email},createdAt:'2026-12-15T05:00:00Z',changes:[{field:'department',oldValue:'Operations',newValue:'Engineering'}]}],pagination:{page:1,limit:10,total:1,totalPages:1},availableActions:['UPDATE']})));
 app.get('/api/v1/goal-plans',(req,res)=>res.json(ok({plans:[{...plan,status:'pending'}],pagination})));
 app.get('/api/v1/employees/:id/identity', (req,res)=>res.json(ok({revision:1,employeeId:req.params.id,loginEmail:staff[0].email,eepApproved:true,history:[]})));
}
const counts={}; app.use('/api/v1',(req,res,next)=>{const name=req.path.split('/')[1];counts[name]=(counts[name]||0)+1;if(failureMode===name)return res.status(503).json({message:'Synthetic upstream failure'});setTimeout(next,responsive?(slowMode===name?1100:30):name==='goal-plans'?80:name==='asana-stats'?900:name==='wes'?1400:name==='attendance'?250:0);});app.get('/fixture-role',(req,res)=>{fixtureRole=req.query.role;res.json({ok:true});});app.get('/api/v1/auth/me',(req,res)=>fixtureRole==='none'?res.status(401).json({message:'Authentication required'}):res.json(ok({user:{...staff[0],role:fixtureRole}})));app.get('/api/v1/employees',(req,res)=>res.json(ok({employees:staff,pagination:{totalPages:1}})));app.get('/api/v1/attendance/me',(req,res)=>res.json(ok({employee:staff[0],month:'2026-12',today:rec(staff[0],1),records:Array.from({length:4},(_,i)=>({...rec(staff[0],i),date:`2026-12-${String(10+i).padStart(2,'0')}`})),summary,retrievedAt:new Date().toISOString()})));app.get('/api/v1/attendance/employees/:id',(req,res)=>res.json(ok({employee:staff.find(x=>x.id===req.params.id)||staff[0],month:'2026-12',today:rec(staff[0],1),records:[rec(staff[0],1)],summary,retrievedAt:new Date().toISOString()})));app.get('/api/v1/attendance/daily',(req,res)=>{const page=Number(req.query.page||1),limit=Number(req.query.limit||10),search=String(req.query.search||'').toLowerCase();const rows=entries.filter(x=>`${x.employee.name} ${x.employee.email}`.toLowerCase().includes(search));res.json(ok({date:'2026-12-15',records:rows.slice((page-1)*limit,page*limit),summary:{totalEmployees:18,recorded:7,checkedIn:4,checkedOut:3,noRecord:11,invalidIdentity:0,late:2,earlyCheckout:0,onSite:5,workFromHome:2},unknownExternalRecords:0,pagination:{page,total:rows.length,totalPages:Math.ceil(rows.length/limit)},retrievedAt:new Date().toISOString()}));});app.get('/api/v1/attendance/reports',(req,res)=>res.json(ok({records:entries.slice(0,10),pagination:{page:1,total:entries.length,totalPages:2},retrievedAt:new Date().toISOString()})));const plan={id:'000000000000000000000099',employee:staff[0],type:'monthly',period:'2026-12',status:'approved',revision:1,createdAt:'2026-12-10T10:00:00Z',goals:[{templateId:'000000000000000000000088',title:'Improve delivery quality',kpi:'Reviewed work',target:'95%',weight:100,progressPct:60,comment:'Making progress'}]};const goal={id:'000000000000000000000088',title:'Improve delivery quality',description:'Deliver reviewed work',type:'monthly',kpi:'Reviewed work',target:'95%',category:'Delivery',status:'active'};const pagination={page:1,limit:10,total:1,totalPages:1};
app.get('/api/v1/employees/me',(req,res)=>res.json(ok({employee:staff[0]})));app.get('/api/v1/employees/:id',(req,res)=>res.json(ok({employee:staff.find(e=>e.id===req.params.id)||staff[0]})));app.get('/api/v1/goal-library',(req,res)=>res.json(ok({goals:[goal],pagination})));app.get('/api/v1/goal-plans/me',(req,res)=>res.json(ok({plans:[plan],pagination})));app.get('/api/v1/goal-plans',(req,res)=>res.json(ok({plans:[plan],pagination})));app.get('/api/v1/goal-plans/:id',(req,res)=>res.json(ok({plan})));app.get('/api/v1/asana-stats/me',(req,res)=>res.json(ok({employee:staff[0],month:req.query.month||'2026-12',summary:{total:4,completed:3,onTime:2,onTimePct:50,delayed:1,pending:1,overdue:1,completedLate:0,unknown:0,withoutDeadline:0},tasks:[],noDeadlineTasks:[],source:'asana_live',report:{timezone:'Asia/Karachi'},calculatedAt:new Date().toISOString()})));app.get('/api/v1/wes/me',(req,res)=>res.json(ok({month:req.query.month||'2026-12',status:'provisional',goalPlanStatus:'approved',source:'live_provisional',score:55,asanaScore:50,goalScore:60,asanaSummary:{total:4,completed:3,onTime:2,onTimePct:50},goalSummary:{goals:plan.goals}})));app.get('/api/v1/wes/me',(req,res)=>res.json(ok({month:req.query.month||'2026-12',status:'unavailable',reason:'No monthly goal plan submitted',goalPlanStatus:'missing',source:'live_provisional',score:null,asanaScore:null,goalScore:null})));app.get('/api/v1/asana-oauth/status',(req,res)=>res.json(ok({connected:false})));app.get('/api/v1/attendance/overview',(req,res)=>res.json(ok({summary:{totalEmployees:18,recorded:7,noRecord:11,checkedIn:4,late:2},retrievedAt:new Date().toISOString()})));app.get('/api/v1/attendance-access',(req,res)=>res.json(ok({rows:staff.map(employee=>({employee,status:'not_registered',eligible:true,attendance:null,pending:[]})),retrievedAt:new Date().toISOString()})));app.get('/api/v1/attendance-access/history',(req,res)=>res.json(ok({operations:[],pagination})));app.get('/api/v1/audit',(req,res)=>res.json(ok({logs:[],pagination})));app.use((req,res,next)=>express.static(root)(req,res,next));app.get('/attendance',(req,res)=>{res.cookie('role',req.query.role||'admin');let html=fs.readFileSync(path.join(root,'index.html'),'utf8');html=html.replace('</body>',`<script>setTimeout(()=>{document.documentElement.setAttribute('data-overflow',String(document.documentElement.scrollWidth>innerWidth));},2500)</script></body>`);res.type('html').send(html);});

app.get('/api/v1/asana-stats/employees/:id',(req,res)=>res.json(ok({employee:staff.find(e=>e.id===req.params.id),month:req.query.month,summary:{total:4,completed:3,onTime:2,onTimePct:50,overdue:1},tasks:[],noDeadlineTasks:[],source:'asana_live',calculatedAt:new Date().toISOString()})));
app.get('/api/v1/wes/employees/:id',(req,res)=>res.json(ok({employee:staff.find(e=>e.id===req.params.id),month:req.query.month,status:'provisional',goalPlanStatus:'approved',source:'live_provisional',score:55,asanaScore:50,goalScore:60,asanaSummary:{total:4,onTimePct:50}})));
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(405).json({ message: 'Fixture operation unavailable' });
  res.sendFile(path.join(root, 'index.html'));
});
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = app.listen(0, '127.0.0.1', async () => {
  const debug = process.argv.includes('--interactions-only') ? 9364 : 9362;
  const profile = fs.mkdtempSync(path.join(tmp, 'eep-performance-browser-'));
  const url = 'http://127.0.0.1:' + server.address().port;
  const browser = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', '--remote-debugging-port=' + debug, '--user-data-dir=' + profile, '--window-size=1440,1000', 'about:blank'], { windowsHide: true });
  let ws;
  try {
    let pages;
    for (let i = 0; i < 60; i++) {
      try { pages = await (await fetch('http://127.0.0.1:' + debug + '/json')).json(); if (pages.length) break; } catch {}
      await pause(100);
    }
    if (!pages?.length) throw new Error('Local Chrome unavailable');
    ws = new WebSocket(pages[0].webSocketDebuggerUrl);
    await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }));
    let id = 0;
    const pending = new Map(), issues = [];
    ws.addEventListener('message', event => {
      const data = JSON.parse(event.data);
      if (data.id && pending.has(data.id)) { pending.get(data.id)(data); pending.delete(data.id); }
      if (data.method === 'Runtime.exceptionThrown') issues.push(data.params.exceptionDetails.text);
    });
    const cmd = (method, params = {}) => new Promise(resolve => { const next = ++id; pending.set(next, resolve); ws.send(JSON.stringify({ id: next, method, params })); });
    const evaluate = async expression => (await cmd('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value;
    const waitFor = async expression => { for (let i = 0; i < 160; i++) { if (await evaluate(expression)) return; await pause(25); } throw new Error('Fixture condition did not render: ' + expression); };
    await cmd('Runtime.enable');
    if (responsive) {
      await require('./responsive-browser.cjs')({ cmd, evaluate, waitFor, url, issues, report: path.resolve(process.argv[3]) });
      return;
    }
    const observations = [];
    const cardReady = (title, expected) => '(' + String(function (title, expected) { const span = [...document.querySelectorAll('main span')].find(node => node.textContent.trim() === title); const card = span?.parentElement?.parentElement; return document.querySelector('main h1')?.textContent === 'Dashboard' && !!card && !card.querySelector('.animate-pulse') && card.textContent.includes(expected); }) + ')(' + JSON.stringify(title) + ',' + JSON.stringify(expected) + ')';
    const dashboard = async (name, navigation) => {
      const started = performance.now(), initial = { ...counts };
      await navigation();
      const timings = {};
      await Promise.all([
        ['shell', 'document.querySelector("main h1")?.textContent === "Dashboard"'],
        ['goals', cardReady('Monthly goals','60%')],
        ['Asana', cardReady('Asana on-time','50%')],
        ['WES', cardReady('WES','55%')],
        ['attendance', cardReady('Attendance','4 days')],
      ].map(async ([source, expression]) => { await waitFor(expression); timings[source + 'Ms'] = Math.round(performance.now() - started); }));
      observations.push({ name, ...timings, requests: Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, value - (initial[key] || 0)])) });
    };
    await dashboard('initial dashboard', () => cmd('Page.navigate', { url: url + '/dashboard' }));
    let started = performance.now(), initial = counts['asana-stats'] || 0;
    await evaluate('document.querySelector(\'a[href="/asana-stats"]\').click()');
    await waitFor('document.querySelector("main h1")?.textContent === "Task Performance" && !!document.querySelector(".metric-strip")');
    observations.push({ name: 'navigate to Task Performance', durationMs: Math.round(performance.now() - started), AsanaRequests: (counts['asana-stats'] || 0) - initial });
    started = performance.now(); initial = counts.wes || 0;
    await evaluate('document.querySelector(\'a[href="/wes"]\').click()');
    await waitFor('document.querySelector("main h1")?.textContent.includes("Work Efficiency") && document.querySelector("main")?.textContent.includes("55")');
    observations.push({ name: 'navigate to WES', durationMs: Math.round(performance.now() - started), wesRequests: (counts.wes || 0) - initial });
    await dashboard('return to dashboard', () => evaluate('document.querySelector(\'a[href="/dashboard"]\').click()'));

    const checks = [];
    if (process.argv.includes('--verify')) {
      await evaluate('document.querySelector(\'a[href="/asana-stats"]\').click()');
      await waitFor('!!document.querySelector(".metric-strip")');
      await fetch(url + '/fixture-control?fail=asana-stats');
      await evaluate('[...document.querySelectorAll("main button")].find(button=>button.textContent.trim()==="Refresh").click()');
      await waitFor('document.querySelector("main").textContent.includes("Refresh failed")');
      checks.push({ name: 'transient failure retains task summary and labels refresh error', passed: await evaluate('!!document.querySelector(".metric-strip") && document.querySelector("main").textContent.includes("Previously retrieved data")') });
      await fetch(url + '/fixture-control');
      // Actual DOM change events; old requests are intentionally allowed to finish.
      const setMonth = value => evaluate('(function(){const input=document.querySelector("main input[type=month]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,' + JSON.stringify(value) + ');input.dispatchEvent(new Event("input",{bubbles:true}));input.dispatchEvent(new Event("change",{bubbles:true}));})()');
      await setMonth('2026-11'); await pause(40); await setMonth('2026-12'); await pause(1800);
      checks.push({ name: 'Asana rapid month switching retains latest selected period', passed: await evaluate('document.querySelector("main input[type=month]").value==="2026-12" && document.querySelector("main").textContent.includes("Report 2026-12") && !document.querySelector("main").textContent.includes("Report 2026-11")') });
      await evaluate('document.querySelector(\'a[href="/wes"]\').click()'); await waitFor('document.querySelector("main").textContent.includes("Report 2026-12")');
      await setMonth('2026-11'); await pause(40); await setMonth('2026-12'); await pause(2000);
      checks.push({ name: 'WES rapid month switching retains latest selected period', passed: await evaluate('document.querySelector("main input[type=month]").value==="2026-12" && document.querySelector("main").textContent.includes("Report 2026-12") && !document.querySelector("main").textContent.includes("Report 2026-11")') });
      await fetch(url + '/fixture-role?role=admin');
      await cmd('Page.navigate',{url:url+'/asana-stats'});await waitFor('!!document.querySelector("#asana-stats-employee")');
      const selectEmployee = id => evaluate('(function(){const select=document.querySelector("#asana-stats-employee");select.value=' + JSON.stringify(id) + ';select.dispatchEvent(new Event("change",{bubbles:true}));})()');
      await selectEmployee(staff[1].id); await pause(40); await selectEmployee(staff[2].id); await pause(1800);
      checks.push({ name: 'Asana rapid employee switching retains latest employee', passed: await evaluate('[...document.querySelectorAll("main span.font-semibold")].some(node=>node.textContent.trim()==="Jordan Lee") && ![...document.querySelectorAll("main span.font-semibold")].some(node=>node.textContent.trim()==="Sam Rivera")') });
      await evaluate('document.querySelector(\'a[href="/wes"]\').click()');await waitFor('!!document.querySelector("#wes-employee-select")');
      await evaluate('const select=document.querySelector("#wes-employee-select");select.value="000000000000000000000002";select.dispatchEvent(new Event("change",{bubbles:true}))');await pause(40);
      await evaluate('document.querySelector("#wes-employee-select").value="000000000000000000000003";document.querySelector("#wes-employee-select").dispatchEvent(new Event("change",{bubbles:true}))');await pause(2100);
      checks.push({ name: 'WES rapid employee switching retains latest employee', passed: await evaluate('[...document.querySelectorAll("main span.font-semibold")].some(node=>node.textContent.trim()==="Jordan Lee") && ![...document.querySelectorAll("main span.font-semibold")].some(node=>node.textContent.trim()==="Sam Rivera")') });
    }

    const output = { conditions: 'Isolated browser fixture; synthetic endpoint delays, no CPU/network throttling; full document first load then SPA navigation; no production services', observations, checks, issues };
    fs.writeFileSync(path.resolve(process.argv[3]), JSON.stringify(output, null, 2));
    console.log(JSON.stringify(output, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { ws?.close(); browser.kill(); server.close(); }
});
