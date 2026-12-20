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
app.use(express.static(build));
app.use((req, res) => req.path.startsWith('/api/') ? res.status(404).end() : res.sendFile(path.join(build, 'index.html')));

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = app.listen(0, '127.0.0.1', async () => {
  const url = 'http://127.0.0.1:' + server.address().port;
  const port = 9373;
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
    const click = async label => assert.equal(await js(`(()=>{const button=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(!button||button.disabled)return false;button.click();return true;})()`), true, label);
    const contains = value => `document.querySelector('main')?.textContent.includes(${JSON.stringify(value)})`;
    const shot = async name => fs.writeFileSync(path.join(output, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    await send('Runtime.enable');
    await send('Page.navigate', { url: url + '/employees/' + employee.id });
    await wait(contains('Personal email support pending'));
    checks.push('HR sees separate login, Asana and Attendance accounts');
    await shot('employee-identity-desktop.png');
    await click('Edit identity');
    await js(`(()=>{const input=[...document.querySelectorAll('label')].find(l=>l.textContent==='Personal email').querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'updated@example.invalid');input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await wait(`[...document.querySelectorAll('button')].some(b=>b.textContent==='Save reviewed changes'&&!b.disabled)`);
    await click('Save reviewed changes');
    await wait(contains('updated@example.invalid'));
    assert.equal(patchCalls, 1); checks.push('Reviewed identity edit reaches fixture API once');
    await click('Review Asana link');
    await wait(`document.querySelector('dialog[open]')?.textContent.includes('External Example')`);
    await shot('asana-review-desktop.png');
    await js(`(()=>{const select=document.querySelector('[aria-label="Action for External Example"]');select.value='exclude';select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await click('Review 1 decisions'); assert.equal(syncCalls, 0);
    await click('Apply reviewed decisions');
    await wait(`document.querySelector('dialog[open]')?.textContent.includes('excluded 1')`);
    assert.equal(syncCalls, 1); checks.push('Asana decision is previewed and explicitly applied');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
    await wait(`!document.querySelector('dialog[open]')`);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1000, deviceScaleFactor: 1, mobile: true });
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));
    await js(`document.querySelector('#linked-accounts-title').scrollIntoView()`);
    await shot('employee-identity-mobile.png'); checks.push('390px layout has no page overflow');
    await fetch(url + '/fixture-role?role=employee');
    await send('Page.navigate', { url: url + '/employees/' + employee.id });
    await wait(`location.pathname==='/unauthorized'`);
    checks.push('Employee cannot open the People profile route');
    assert.deepEqual(exceptions, []);
    fs.writeFileSync(path.join(output, 'browser-results.json'), JSON.stringify({ checks, exceptions, synthetic: true }, null, 2));
    console.log(JSON.stringify({ passed: checks.length, exceptions: exceptions.length }));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { socket?.close(); chrome.kill(); server.close(); }
});
