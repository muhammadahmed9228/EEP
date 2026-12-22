// Reuse the established CDP fixture harness, replacing its scenario with Task Performance only.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const file=path.join(__dirname,'attendance-v2-browser.cjs');let source=fs.readFileSync(file,'utf8');
source=source.replace("app.get(base + '/employees', (_, res) => ok(res, { employees: [employee], pagination: { totalPages: 1, page: 1, total: 1 } }));", "let taskRequests=0;app.get(base+'/employees',(req,res)=>setTimeout(()=>ok(res,{employees:[{...employee,id:String(req.query.page).padStart(24,'0'),name:'Fixture '+req.query.page}],pagination:{totalPages:5,page:Number(req.query.page),total:5}}),100));app.get(base+'/asana-stats/me',(_,res)=>{taskRequests++;setTimeout(()=>ok(res,{employee,summary:{total:1,completed:1,onTime:1,onTimePct:100},tasks:[{gid:'1',name:'Fixture task',status:'on_time'}],noDeadlineTasks:[],report:{timezone:'Asia/Karachi'},calculatedAt:new Date().toISOString()}),700);});");
const begin=source.indexOf("    await send('Runtime.enable');"),end=source.indexOf('    assert.deepEqual(exceptions, []);',begin);
source=source.slice(0,begin)+`
    await send('Runtime.enable');
    const started=performance.now();
    await send('Page.navigate',{url:url+'/asana-stats'});
    await wait("!!document.querySelector('#asana-stats-employee')&&!document.querySelector('#asana-stats-employee').disabled&&document.querySelector('#asana-stats-employee').getAttribute('aria-busy')==='true'");
    const firstDirectoryMs=Math.round(performance.now()-started);
    await wait("document.querySelector('#asana-stats-employee')?.getAttribute('aria-busy')==='false'");
    const completeDirectoryMs=Math.round(performance.now()-started);
    await wait("document.querySelector('main')?.textContent.includes('Fixture task')");
    const coldMs=Math.round(performance.now()-started);
    assert.equal(taskRequests,1);checks.push('Cold statistics use one request; first directory page is usable while remaining pages load');
    await js("[...document.querySelectorAll('button')].find(button=>button.getAttribute('aria-label')==='Account menu').click()");
    await wait("[...document.querySelectorAll('button')].some(button=>button.textContent==='My profile')");
    await js("[...document.querySelectorAll('button')].find(button=>button.textContent==='My profile').click()");
    await wait("location.pathname==='/profile/me'");
    const warmStart=performance.now();
    await js("[...document.links].find(link=>link.pathname==='/asana-stats').click()");
    await wait("document.querySelector('main')?.textContent.includes('Fixture task')");
    const warmMs=Math.round(performance.now()-warmStart);
    assert.equal(taskRequests,1);checks.push('Warm SPA navigation restores statistics with no duplicate request');
    fs.writeFileSync(path.join(output,'task-timings.json'),JSON.stringify({synthetic:true,statsDelayMs:700,directoryPageDelayMs:100,directoryPages:5,firstDirectoryMs,completeDirectoryMs,coldMs,warmMs,statisticsRequests:taskRequests},null,2));
`+source.slice(end);
const fixture=new Module(file,module);fixture.filename=file;fixture.paths=module.paths;fixture._compile(source,file);
