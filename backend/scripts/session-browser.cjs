const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');const express=require('express');
const build=path.resolve(process.argv[2]),output=path.resolve(process.argv[3]);
const apiFile=fs.readdirSync(path.join(build,'assets')).find(name=>/^api-.*\.js$/.test(name));
const app=express();app.use(express.json());const sessions=new Map();let next=0;
const ok=(res,data)=>res.json({success:true,data});
const user=req=>sessions.get((req.headers.cookie||'').match(/fixture=([^;]+)/)?.[1]);
app.post('/api/v1/auth/login',(req,res)=>{const name=req.body.email.split('@')[0];const employee={id:String(++next).padStart(24,'0'),name,email:req.body.email,role:'employee',status:'active'};const key=String(next);sessions.set(key,employee);res.cookie('fixture',key,{httpOnly:true,sameSite:'lax'});ok(res,{user:employee});});
app.post('/api/v1/auth/logout',(req,res)=>{res.clearCookie('fixture');ok(res,{});});
app.get('/api/v1/auth/me',(req,res)=>user(req)?ok(res,{user:user(req)}):res.status(401).json({message:'Authentication required'}));
app.get('/api/v1/fixture/late',(_req,res)=>setTimeout(()=>res.status(401).json({message:'Old request expired'}),1500));
app.get('/api/v1/fixture/forbidden',(_req,res)=>res.status(403).json({message:'Not permitted'}));
app.get('/api/v1/fixture/offline',(req)=>req.socket.destroy());
app.use('/api/v1',(req,res)=>{if(!user(req))return res.status(401).json({message:'Authentication required'});if(req.path==='/employees/me')return ok(res,{employee:user(req)});ok(res,{});});
app.use(express.static(build));app.use((_req,res)=>res.sendFile(path.join(build,'index.html')));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function connect(url){const socket=new WebSocket(url);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));let id=0;const pending=new Map();socket.addEventListener('message',event=>{const data=JSON.parse(event.data);if(pending.has(data.id)){const {resolve,reject}=pending.get(data.id);pending.delete(data.id);data.error?reject(Error(data.error.message)):resolve(data.result);}});return {send:(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));}),close:()=>socket.close()};}
const server=app.listen(0,'127.0.0.1',async()=>{
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'eep-session-browser-')),port=9383,url='http://127.0.0.1:'+server.address().port;
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-background-networking','--remote-debugging-port='+port,'--user-data-dir='+profile,'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','about:blank'],{windowsHide:true,stdio:'ignore'});
const sockets=[];let browser;const checks=[];
try{
let version;for(let i=0;i<80;i++){try{version=await(await fetch('http://127.0.0.1:'+port+'/json/version')).json();break;}catch{await pause(100);}}if(!version)throw Error('Browser unavailable');browser=await connect(version.webSocketDebuggerUrl);
async function tab(context){const {targetId}=await browser.send('Target.createTarget',{url:'about:blank',browserContextId:context});const list=await(await fetch('http://127.0.0.1:'+port+'/json')).json();const connection=await connect(list.find(item=>item.id===targetId).webSocketDebuggerUrl);sockets.push(connection);const js=async expression=>{const result=await connection.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.text);return result.result?.value;};const wait=async expression=>{for(let i=0;i<150;i++){if(await js(expression))return;await pause(40);}throw Error('Timed out: '+expression);};return {js,wait,go:pathname=>connection.send('Page.navigate',{url:url+pathname}),api:()=>js('import('+JSON.stringify('/assets/'+apiFile)+').then(module=>{window.fixtureApi=Object.values(module).find(value=>value?.interceptors&&value?.get);return !!window.fixtureApi;})')};}
const ca=(await browser.send('Target.createBrowserContext')).browserContextId,cb=(await browser.send('Target.createBrowserContext')).browserContextId;
const a=await tab(ca),b=await tab(cb);
async function login(t,name){await t.wait("!!document.querySelector('#login-password')");await t.js("(()=>{const set=(selector,value)=>{const input=document.querySelector(selector);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));};set('input[type=email]',"+JSON.stringify(name+'@example.invalid')+");set('#login-password','synthetic-password');})()");await t.js("document.querySelector('form').requestSubmit()");await t.wait("!!document.querySelector('[aria-label=\"Account menu\"]')&&document.body.textContent.includes("+JSON.stringify(name)+")");}
await a.go('/login');await b.go('/login');await login(a,'Alpha');await login(b,'Beta');checks.push('Two browser contexts sign in as separate employees simultaneously');
const sibling=await tab(ca);await sibling.go('/dashboard');await sibling.wait("!!document.querySelector('[aria-label=\"Account menu\"]')&&document.body.textContent.includes('Alpha')");await a.api();
await a.js("fixtureApi.get('/fixture/forbidden').catch(error=>error.status)");assert.ok(await a.js("document.body.textContent.includes('Alpha')"));await a.js("fixtureApi.get('/fixture/offline').catch(error=>error.status)");assert.ok(await a.js("document.body.textContent.includes('Alpha')"));checks.push('403 and network errors preserve the active session');
await a.js("window.late=fixtureApi.get('/fixture/late').catch(error=>{window.lateResult=error;return null;});true");
await a.js("document.querySelector('[aria-label=\"Account menu\"]').click()");await a.wait("[...document.querySelectorAll('button')].some(button=>button.textContent==='Sign out')");await a.js("[...document.querySelectorAll('button')].find(button=>button.textContent==='Sign out').click()");await a.wait("!!document.querySelector('#login-password')");await sibling.wait("!!document.querySelector('#login-password')");checks.push('Logout clears another tab sharing the cookie context');
await login(a,'Gamma');await a.wait('!!window.lateResult');assert.equal(await a.js('window.lateResult.staleSession'),true);assert.ok(await a.js("document.body.textContent.includes('Gamma')"));assert.ok(await b.js("document.body.textContent.includes('Beta')"));checks.push('Late 401 cannot log out the new account; another browser context remains signed in');
await b.api();sessions.clear();await b.js("fixtureApi.get('/employees/me',{cache:false}).catch(error=>error.status)");await b.wait("!!document.querySelector('#login-password')");checks.push('Confirmed revoked session redirects cleanly to login');
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify({synthetic:true,browser:version.Browser,checks},null,2));console.log(JSON.stringify({passed:checks.length,browser:version.Browser}));
}catch(error){console.error(error.message);process.exitCode=1;}finally{for(const socket of sockets)socket.close();browser?.close();chrome.kill();server.close();}
});
