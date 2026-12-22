// Synthetic fixture for the production Vite build compiled with VITE_API_BASE_URL=/api/v1.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const express = require('express');
const app = express();
app.use(express.json());
const base = '/api/v1';
const employee = { id: '000000000000000000000001', name: 'Alex Example', email: 'alex.login@example.invalid', department: 'Product', designation: 'Designer', status: 'active', role: 'employee', identityRevision: 1 };
const identity = { employeeId: employee.id, revision: 1, loginEmail: employee.email, companyEmail: 'alex@9xero.com', personalEmail: 'alex.personal@example.invalid', asanaEmail: 'alex.asana@example.invalid', asanaUserGid: '9001', attendanceEmail: 'alex.attendance@example.invalid', attendanceStatus: 'pending_integration', eepApproved: true, loginVerified: true, history: [] };
const members = [{ asanaUserGid: '9001', name: employee.name, email: identity.asanaEmail, isGuest: true, active: true, status: 'linked', mongoUserId: employee.id }, { asanaUserGid: '9002', name: 'External Example', email: 'external@example.invalid', isGuest: true, active: true, status: 'unlinked' }];
let role = 'admin';
let patchCalls = 0, syncCalls = 0;
const ok = (res, data) => res.json({ success: true, data });
const build = path.resolve(process.argv[2]);
const output = path.resolve(process.argv[3]);
fs.mkdirSync(output, { recursive: true });
app.get('/fixture-role', (req, res) => { role = req.query.role; ok(res, {}); });
app.get(base + '/auth/me', (_, res) => ok(res, { user: { ...employee, name: 'HR Example', role } }));
app.get(base + '/employees', (_, res) => ok(res, { employees: [employee], pagination: { totalPages: 1, page: 1, total: 1 } }));
app.get(base + '/audit', (_, res) => ok(res, { logs: [], pagination: { totalPages: 1 } }));
app.get(base + '/employees/asana/workspaces', (_, res) => ok(res, { workspaces: [{ gid: '900', name: 'Synthetic workspace' }] }));
app.get(base + '/employees/asana/workspaces/900/preview', (_, res) => ok(res, { total: 2, users: members, previewId: 'synthetic-preview', counts: { linked: 1, newCompany: 0, newPersonal: 1, conflicts: 0, review: 0, unavailable: 0, missingEmail: 0, unlinked: 1, excluded: 0 } }));
app.post(base + '/employees/asana/workspaces/900/sync', (req, res) => {
  if (req.body.previewId !== 'synthetic-preview' || req.body.decisions[0]?.action !== 'exclude') return res.status(400).end();
  syncCalls++; members[1].status = 'excluded';
  ok(res, { created: 0, linked: 0, excluded: 1, included: 0, skipped: 0 });
});
app.get(base + '/employees/:id/identity', (_, res) => ok(res, identity));
app.patch(base + '/employees/:id/identity', (req, res) => {
  if (req.body.revision !== identity.revision) return res.status(409).end();
  patchCalls++; Object.assign(identity, req.body, { revision: identity.revision + 1 }); ok(res, identity);
});
app.get(base + '/employees/:id', (_, res) => ok(res, { employee }));
const remoteId='000000000000000000000099';let version=1,proofVerified=false, proofStatus;
app.get(base+'/attendance-access',(_,res)=>ok(res,{capabilities:{version:2,personalEmail:true,emailReplacement:true,verificationStatus:true},rows:[{employee,attendance:{employeeId:remoteId,email:'alex@gmail.com',pendingEmail:'newalex@gmail.com',accessVersion:version,approved:false,active:true,verified:false,status:'pending_approval'},pending:[],reconciled:true,status:'pending_approval',eligible:true}],identities:[{employeeId:remoteId,email:'alex@gmail.com',accessVersion:version}]}));
app.get(base+'/attendance-access/v2/verification/:id',(req,res)=>{
  assert.equal(req.params.id,employee.id);
  if (!['admin','superadmin'].includes(role)) return res.status(403).end();
  ok(res,{status:proofStatus||(proofVerified?'verified':'pending'),canConfirm:!proofStatus&&proofVerified,accessVersion:version,reservedEmail:'newalex@gmail.com',
    pendingExpiresAt:new Date(Date.now()+(proofStatus==='expired'?-1000:900000)).toISOString(),
    proofExpiresAt:proofVerified||proofStatus==='proof_expired'?new Date(Date.now()+(proofStatus?-1000:300000)).toISOString():null});
});
app.get(base+'/attendance-access/history',(_,res)=>ok(res,{operations:[]}));
app.post(base+'/attendance-access/v2/operations',(req,res)=>{assert.equal(req.body.action,'authorize');assert.equal(req.body.expectedVersion,1);version++;ok(res,{id:req.body.requestId,state:'completed'});});
app.get(base+'/attendance-identity/me',(_,res)=>ok(res,{email:'alex@gmail.com',status:'verification_pending',pendingEmail:'newalex@gmail.com',pendingEmailExpiresAt:new Date(Date.now()+900000).toISOString()}));
app.post(base+'/attendance-identity/me/proof',(req,res)=>{
  if (req.body.requestCode) return res.status(429).json({success:false,message:'Wait before requesting another code.',retryAfterSeconds:60,proofCooldown:true});
  assert.equal(req.body.otp,'123456');proofVerified=true;ok(res,{verified:true,message:'Mailbox verified. Ask HR to confirm the replacement.'});
});
app.get(base+'/attendance/me',(_,res)=>ok(res,{employee,month:'2026-12',records:[{recordId:'location-fixture',date:'2026-12-01',location:'24.123456,67.123456',checkOutLocation:'24.654321,67.654321',locationAccuracyMeters:0,checkOutAccuracyMeters:12,checkInAt:'2026-12-01T05:00:00Z',checkOutAt:'2026-12-01T13:00:00Z'},{recordId:'historical-fixture',date:'2026-12-02'}],summary:{presentDays:2,totalWorkingHours:0},today:null}));
app.use(express.static(build));
app.use((req, res) => req.path.startsWith('/api/') ? res.status(404).end() : res.sendFile(path.join(build, 'index.html')));

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = app.listen(0, '127.0.0.1', async () => {
  const url = 'http://127.0.0.1:' + server.address().port;
  const port = 9377;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'eep-identity-chrome-'));
  const chrome = spawn(process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1440,1000', 'about:blank'], { windowsHide: true });
  let socket;
  try {
    let tabs;
    for (let attempt = 0; attempt < 60; attempt++) {
      try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {}
      await pause(100);
    }
    assert.ok(tabs?.length, 'Chrome opened');
    socket = new WebSocket(tabs[0].webSocketDebuggerUrl);
    await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
    const pending = new Map(), exceptions = [], checks = [];
    let counter = 0;
    socket.addEventListener('message', event => {
      const data = JSON.parse(event.data);
      if (data.method === 'Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.text);
      if (pending.has(data.id)) { pending.get(data.id)(data.result); pending.delete(data.id); }
    });
    const send = (method, params = {}) => new Promise(resolve => { const id = ++counter; pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params })); });
    const js = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
    const wait = async expression => { for (let attempt = 0; attempt < 120; attempt++) { if (await js(expression)) return; await pause(40); } throw new Error(`Timed out: ${expression}`); };
    const buttonEnabled = label => `[...document.querySelectorAll('button')].some(b=>b.textContent.trim()===${JSON.stringify(label)}&&!b.disabled)`;
    const click = async label => assert.equal(await js(`(()=>{const button=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!button||button.disabled)return false;button.click();return true;})()`), true, label);
    const contains = value => `document.querySelector('main')?.textContent.includes(${JSON.stringify(value)})`;
    const shot = async name => fs.writeFileSync(path.join(output, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    await send('Runtime.enable');
    await send('Page.navigate',{url:url+'/employees'});
    await wait("document.querySelector('main')?.textContent.includes('People')");
    await click('Attendance Access');
    await wait("document.querySelector('main')?.textContent.includes('Attendance identities and access')");
    await wait(contains('Use a company email or personal Gmail.'));
    await wait(buttonEnabled('Review'));
    await js("document.querySelector('input[aria-label=\"Select Alex Example\"]').click()");
    await wait(contains('1 selected'));
    await js("document.querySelector('input[aria-label=\"Select Alex Example\"]').click()");
    await wait(contains('0 selected'));
    await js("[...document.querySelectorAll('label')].find(label=>label.textContent.includes('Select eligible filtered')).querySelector('input').click()");
    await wait(contains('1 selected'));
    checks.push('Individual and filtered select-all checkboxes retain the correct count');
    await click('Review');
    assert.ok(await js("!!document.querySelector('dialog[open]')"));
    assert.equal(await js("document.querySelector('option[value=replace-confirm]').textContent"), 'Confirm verified email change');
    await js("const action=document.querySelector('[aria-label=\"Attendance action\"]');action.value='authorize';action.dispatchEvent(new Event('change',{bubbles:true}))");
    await js("const email=document.querySelector('input[type=email]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(email,'Alex+eep@gmail.com');email.dispatchEvent(new Event('input',{bubbles:true}));const reason=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(reason,'Reviewed synthetic employee');reason.dispatchEvent(new Event('input',{bubbles:true}));");
    await wait("[...document.querySelectorAll('button')].some(b=>b.textContent==='Review action'&&!b.disabled)");
    await click('Review action');
    await shot('v2-reconciliation-desktop.png');
    await click('Confirm reviewed action');
    await wait("document.querySelector('main')?.textContent.includes('completed')");
    checks.push('HR explicitly reviews and confirms a canonical Gmail approval');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:1000,deviceScaleFactor:1,mobile:true});
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));
    await shot('v2-reconciliation-mobile.png');checks.push('Mobile admin page has no document overflow');
    const confirmation = "(()=>{const action=document.querySelector('[aria-label=\"Attendance action\"]');action.value='replace-confirm';action.dispatchEvent(new Event('change',{bubbles:true}));})()";
    const consent = "(()=>{const reason=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(reason,'Reviewed proof');reason.dispatchEvent(new Event('input',{bubbles:true}));})()";
    await js(confirmation);
    const confirmationBlocked = "[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Review action'&&b.disabled)";
    await wait(contains('Awaiting mailbox verification'));
    assert.ok(await js(confirmationBlocked));
    checks.push('HR sees pending verification and cannot advance replacement');
    proofStatus='proof_expired';
    await click('Refresh verification');
    await wait(contains('Verification proof expired'));
    assert.ok(await js(contains('request a new code')));
    assert.ok(await js(contains('Verification proof deadline')));
    assert.ok(await js(confirmationBlocked));
    proofStatus='expired';
    await click('Refresh verification');
    await wait(contains('Email change expired'));
    assert.ok(await js(contains('Choose Start email change')));
    assert.ok(await js(confirmationBlocked));
    checks.push('Expired proof and expired change show separate recovery steps and block confirmation');
    proofStatus=undefined;
    await fetch(url+'/fixture-role?role=employee');
    await send('Page.navigate',{url:url+'/attendance'});
    await wait("document.querySelector('main')?.textContent.includes('Verify newalex@gmail.com')");
    await wait("[...document.querySelectorAll('summary')].some(node=>node.textContent==='Location details')");
    await js("[...document.querySelectorAll('summary')].filter(node=>node.textContent==='Location details').forEach(node=>node.click())");
    assert.ok(await js("document.querySelector('main').textContent.includes('Latitude: 24.123456')&&document.querySelector('main').textContent.includes('Latitude: 24.654321')&&document.querySelector('main').textContent.includes('Accuracy: 0 m')&&document.querySelector('main').textContent.includes('Latitude: Not captured')"));
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));
    checks.push('Mobile own-attendance history keeps both locations separate and marks missing historical coordinates');
    await click('Send verification code');
    await wait("[...document.querySelectorAll('button')].some(b=>b.textContent.startsWith('Send again in')&&b.disabled)");
    checks.push('Rate limited resend displays a cooldown without blocking verification');
    await js("const input=document.querySelector('input[autocomplete=\"one-time-code\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'123456');input.dispatchEvent(new Event('input',{bubbles:true}));");
    await pause(100);
    await click('Verify mailbox');
    await wait("document.querySelector('main')?.textContent.includes('Mailbox verified')");
    assert.equal(proofVerified,true);
    await shot('v2-own-proof-mobile.png');checks.push('Employee verifies their own reserved mailbox with the fixture API');
    await fetch(url+'/fixture-role?role=superadmin');
    await send('Page.navigate',{url:url+'/employees'});
    await wait(contains('People'));
    await click('Attendance Access');
    await wait(contains('Attendance identities and access'));
    await wait(buttonEnabled('Review'));
    await click('Review');
    await js(confirmation);
    await js(consent);
    await wait(contains('Mailbox verified'));
    await wait("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Review action'&&!b.disabled)");
    checks.push('CEO can review replacement after fresh verification');
    await send('Page.navigate',{url:url+'/profile/me?security=1'});
    await wait("!!document.querySelector('input[type=password]')");
    await js("document.querySelector('button[aria-label=\"Show password\"]').click()");
    assert.ok(await js("!!document.querySelector('button[aria-label=\"Hide password\"][aria-pressed=true]')"));
    await js("document.querySelector('button[aria-label=\"Hide password\"]').click()");
    assert.ok(await js("!!document.querySelector('input[type=password]')"));
    checks.push('Profile password toggle is accessible and preserves password fields');
    assert.deepEqual(exceptions, []);
    fs.writeFileSync(path.join(output, 'browser-results.json'), JSON.stringify({ checks, exceptions, synthetic: true }, null, 2));
    console.log(JSON.stringify({ passed: checks.length, exceptions: exceptions.length }));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { socket?.close(); chrome.kill(); server.close(); }
});
