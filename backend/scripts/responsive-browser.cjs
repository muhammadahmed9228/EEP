// Invoked by performance-browser.cjs --responsive with isolated fixture data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const widths = [320, 360, 375, 390, 414, 768, 1024, 1440];
const id = '000000000000000000000001';
const employeePages = [
  ['/dashboard', 'Dashboard', 'Monthly goals'],
  ['/attendance', 'Attendance', 'Attendance calendar'],
  ['/goals/my', 'My Goals', 'Approved'],
  ['/goals/select', 'Select Goals'],
  ['/profile/me', 'My Profile', 'Alex Morgan'],
];
const managementPages = [
  ['/dashboard', 'Dashboard', 'Today across the company'],
  ['/employees', 'People', 'Alex Morgan'],
  ['/attendance', 'Attendance', 'Team attendance'],
  ['/goals/approvals', 'Goal approvals', 'Review plan'],
  [`/employees/${id}`, 'Employee details', 'Alex Morgan'],
];
const sharedPages = [
  ['/goals/library', 'Goal Library', 'Improve delivery quality'],
  ['/asana-stats', 'Task Performance', 'Report 2026-12'],
  ['/wes', 'Work Efficiency Score', 'Report 2026-12'],
  ['/settings', 'Settings', 'Asana'],
];

module.exports = async function verifyResponsive({ cmd, evaluate, waitFor, url, issues, report }) {
  const folder = path.dirname(report);
  fs.mkdirSync(folder, { recursive: true });
  const cases = [], interactions = [];
  const includes = value => `document.querySelector("main")?.textContent.includes(${JSON.stringify(value)})`;
  const button = (label, code) => `(()=>{const el=[...document.querySelectorAll('button')].find(b=>
    b.getClientRects().length && (b.getAttribute('aria-label')===${JSON.stringify(label)}||b.textContent.trim()===${JSON.stringify(label)}));
    if(!el||el.disabled)return false;${code}})()`;
  async function click(label) {
    const target = button(label,'return true;');
    await waitFor(target);
    assert.equal(await evaluate(button(label,'el.click();return true;')),true,label);
  }
  async function touch(label) {
    const point = await evaluate(button(label,`el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2,height:r.height,width:r.width};`));
    assert.ok(point.height >= 40 && point.width >= 40, `${label} touch target`);
    await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point.x,y:point.y}]});
    await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  const snapshot = async name => {
    const { result: { data } } = await cmd('Page.captureScreenshot', {format:'png'});
    fs.writeFileSync(path.join(folder, name + '.png'), Buffer.from(data,'base64'));
  };
  async function move(width, height = 830) {
    await cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});
    await cmd('Emulation.setTouchEmulationEnabled',{enabled:width<768});
  }
  async function go(route, heading, ready) {
    await cmd('Page.navigate',{url:url+route});
    await waitFor(`document.querySelector('main h1')?.textContent.includes(${JSON.stringify(heading)})`);
    if (ready) await waitFor(includes(ready));
  }
  async function measure(width, role, route) {
    const result = await evaluate(`(()=>{const v=document.documentElement.clientWidth;
      const clipped=[...document.querySelectorAll('.responsive-records')].filter(n=>innerWidth<768&&n.getClientRects().length&&n.scrollWidth>n.clientWidth+1);
      return {viewport:v,page:document.documentElement.scrollWidth,clipped:clipped.map(n=>n.textContent.slice(0,60))};})()`);
    cases.push({width,role,route,...result});
    assert.ok(result.page<=result.viewport+1 && !result.clipped.length,`${role} ${route} @ ${width}: ${JSON.stringify(result)}`);
  }
  const setRole = role => fetch(url+'/fixture-role?role='+role);
  const setAccess = version => fetch(url+'/responsive-state?v2='+String(version===2));
  const testedWidths = process.argv.includes('--interactions-only') ? [] : widths;
  for (const width of testedWidths) {
    await move(width);
    const manager = width === 414 || width === 1024 ? 'superadmin' : 'admin';
    await setRole(manager);
    for (const page of [...managementPages,...sharedPages]) {
      await go(...page);
      await measure(width,manager,page[0]);
      if (width === 1440 && page[0] === '/dashboard') await snapshot('overview-1440');
      if (width === 390 && page[0] === '/goals/library') await snapshot('goal-library-390');
      if (width === 320 && page[0] === '/attendance') await snapshot('attendance-320');
      if (page[0] === '/employees') {
        await snapshot(`people-${width}`);
        await setAccess(1);
        await click('Attendance Access');
        await waitFor(includes('Access status'));
        await measure(width,manager,'/employees#attendance-v1');
        await setAccess(2);
        await click('Directory');
        await click('Attendance Access');
        await waitFor(includes('Attendance identities and access'));
        await waitFor(includes('Use a company email or personal Gmail.'));
        await measure(width,manager,'/employees#attendance-v2');
        if (width === 390) await snapshot('attendance-access-390');
        await click('Audit History');
        await waitFor(includes('HR Example'));
        await measure(width,manager,'/employees#audit');
      }
      if (page[0] === '/attendance') {
        await click('Reports');
        await waitFor(includes('Historical reports'));
        assert.ok(await evaluate(`[...document.querySelectorAll('main button')].some(b=>b.textContent.trim()==='Export CSV'&&b.disabled)`));
        await measure(width,manager,'/attendance#reports');
        await click('Generate report');
        await waitFor(includes('Report results'));
        await measure(width,manager,'/attendance#results');
      }
    }
    await setRole('employee');
    for (const page of [...employeePages,...sharedPages]) {
      await go(...page);
      await measure(width,'employee',page[0]);
    }
  }
  await move(320);
  await setRole('admin');
  await go('/employees','People','Alex Morgan');
  assert.equal(await evaluate('!!document.querySelector("dialog[open]")'),false);
  await touch('Open navigation');
  await waitFor(`!!document.querySelector('dialog[open] nav[aria-label="Mobile navigation"]')`);
  await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await waitFor('!document.querySelector("dialog[open]")');
  interactions.push('Mobile drawer opens by touch and returns to the page on Escape');
  const menuBounds = `(()=>{const m=document.querySelector('[role=menu]');if(!m)return null;
    const r=m.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})()`;
  await touch('People tools');
  await waitFor(menuBounds);
  await move(360, 310);
  await waitFor(menuBounds);
  await snapshot('menu-small-viewport');
  await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:3,y:3}]});
  await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await waitFor('!document.querySelector("[role=menu]")');
  interactions.push('Action menu fits a resized viewport and dismisses on outside touch');
  await move(320);
  await go('/employees','People','Alex Morgan');
  const rowMenu = 'Actions for Alex Morgan';
  await click(rowMenu);
  try { await waitFor(menuBounds); } catch (error) {
    await snapshot('row-menu-failure');
    const diagnostic = await evaluate(`(()=>{const anchor=document.querySelector('[aria-label="Actions for Alex Morgan"]');
      const panel=document.querySelector('[role=menu]');return {open:anchor?.getAttribute('aria-expanded'),
      anchor:anchor?.getBoundingClientRect().toJSON(), panel:panel?.getBoundingClientRect().toJSON(),
      width:innerWidth,height:innerHeight};})()`);
    throw new Error(`Row menu did not fit: ${JSON.stringify(diagnostic)}`, {cause:error});
  }
  await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'End',code:'End',windowsVirtualKeyCode:35});
  await waitFor('document.activeElement?.textContent.trim()==="View details"');
  await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await waitFor(`document.activeElement?.getAttribute('aria-label')===${JSON.stringify(rowMenu)}`);
  interactions.push('Row menu supports keyboard movement and restores focus to its trigger');
  await move(390);
  await go('/employees','People','Alex Morgan');
  await touch('Add Employee');
  await waitFor('!!document.querySelector("dialog[open]")');
  await move(390, 360);
  const dialogFits = `(()=>{const d=document.querySelector('dialog[open]'), b=d.getBoundingClientRect();
    return b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&d.scrollHeight>d.clientHeight;})()`;
  await waitFor(dialogFits);
  await evaluate(`(()=>{const d=document.querySelector('dialog[open]');d.scrollTop=d.scrollHeight;})()`);
  await waitFor(`(()=>{const d=document.querySelector('dialog[open]'), button=d?.querySelector('button[type=submit]');
    if(!button)return false;const r=button.getBoundingClientRect(), v=d.getBoundingClientRect();
    return r.top>=v.top&&r.bottom<=v.bottom+1&&button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})()`);
  await snapshot('employee-form-short-viewport');
  await click('Close dialog');
  interactions.push('Mobile form fits a keyboard-height viewport and its submit control is reachable');
  await move(320);
  await fetch(url+'/responsive-state?slow=goal-library');
  await go('/goals/library','Goal Library','Loading goal library');
  await measure(320,'admin','/goals/library#loading');
  await waitFor(includes('Improve delivery quality'));
  await fetch(url+'/responsive-state?fail=goal-library');
  await go('/goals/library','Goal Library','Synthetic upstream failure');
  await measure(320,'admin','/goals/library#error');
  await fetch(url+'/responsive-state?empty=goal-library');
  await go('/goals/library','Goal Library','No goal templates found');
  await measure(320,'admin','/goals/library#empty');
  await setRole('none');
  await cmd('Page.navigate',{url:url+'/login'});
  await waitFor('document.querySelector("#login-email")!==null');
  await measure(320,'signed-out','/login');
  assert.deepEqual(issues,[]);
  fs.writeFileSync(report,JSON.stringify({ widths:testedWidths, cases, interactions, issues },null,2));
  console.log(JSON.stringify({ cases:cases.length, interactions:interactions.length, issues:issues.length }));
};
