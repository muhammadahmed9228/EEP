// Isolated benchmark: synthetic records and transport only. Never loads .env or connects to MongoDB.
const { performance } = require('node:perf_hooks');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
process.env.ASANA_WORKSPACE_GID = '12345';
process.env.ASANA_REPORT_TIMEZONE = 'Asia/Karachi';
const root = path.resolve(__dirname, '..');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let requests = 0, databaseReads = 0;
const employee = id => ({ _id: id, name: 'Synthetic employee', email: 'fixture@example.invalid', status: 'active', asanaUserGid: id.endsWith('2') ? '222' : '111' });
const stub = (file, exports) => { const id = require.resolve(path.join(root, file)); require.cache[id] = { id, filename: id, loaded: true, exports }; };
stub('src/modules/users/user.model.js', { findById(id) { return { select() { return this; }, async lean() { databaseReads++; await pause(5); return employee(id); } }; } });
stub('src/modules/goals/goalPlan.model.js', { findOne() { return { async lean() { databaseReads++; await pause(5); return { status: 'approved', goals: [{ weight: 34, progressPct: 50 }, { weight: 33, progressPct: 80 }, { weight: 33, progressPct: 100 }] }; } }; } });
stub('src/integrations/asana/asana.token.js', { getAccessToken: async () => 'synthetic-token' });
const transport = { async get(_url, config) { requests++; await pause(80); const page = Number(config.params.offset || 0); return { data: { data: Array.from({ length: 100 }, (_, i) => ({ gid: String(page * 100 + i), name: 'Synthetic task', completed: true, completed_at: '2026-12-10T10:00:00Z', due_on: '2026-12-10', assignee: { gid: config.params.assignee } })), next_page: page < 2 ? { offset: String(page + 1) } : null } }; } };
require(path.join(root, 'node_modules/axios')).create = () => transport;
if (process.argv.includes('--baseline')) {
  // Evaluate original branch versions without checking out files or disturbing the working tree.
  const Module = require('node:module');
  const { execFileSync } = require('node:child_process');
  for (const file of ['src/integrations/asana/asana.tasks.client.js', 'src/modules/asanaStats/asanaStats.service.js', 'src/modules/wes/wes.service.js']) {
    const filename = path.join(root, file);
    const original = execFileSync('git', ['show', 'HEAD:backend/' + file], { cwd: root, encoding: 'utf8', windowsHide: true });
    const compiled = new Module(filename);
    compiled.filename = filename; compiled.paths = Module._nodeModulePaths(path.dirname(filename)); require.cache[filename] = compiled;
    compiled._compile(original, filename);
  }
}
const stats = require('../src/modules/asanaStats/asanaStats.service');
const wes = require('../src/modules/wes/wes.service');
const first = '000000000000000000000001', second = '000000000000000000000002';
async function measure(name, run) { const started = performance.now(), initial = requests, reads = databaseReads; const value = await run(); return { name, durationMs: Math.round((performance.now() - started) * 10) / 10, upstreamRequests: requests - initial, databaseReads: databaseReads - reads, value }; }
(async () => {
  const observations = [];
  for (const [name, run] of [
    ['cold dashboard Asana + WES', () => Promise.all([stats.getEmployeeStats(first, '2026-12'), wes.getWes(first, '2026-12')])],
    ['warm dashboard Asana + WES', () => Promise.all([stats.getEmployeeStats(first, '2026-12'), wes.getWes(first, '2026-12')])],
    ['navigate to Asana', () => stats.getEmployeeStats(first, '2026-12')],
    ['navigate to WES', () => wes.getWes(first, '2026-12')],
    ['switch month', () => stats.getEmployeeStats(first, '2026-11')],
    ['switch employee', () => stats.getEmployeeStats(second, '2026-12')],
    ['10 identical concurrent reads', () => Promise.all(Array.from({ length: 10 }, () => stats.getEmployeeStats(first, '2026-12')))],
    ['10 cold identical concurrent reads', () => { require('../src/utils/readCache').clearReadCaches(); return Promise.all(Array.from({ length: 10 }, () => stats.getEmployeeStats(first, '2026-12'))); }],
    ['read after successful mutation invalidation', () => { require('../src/utils/readCache').clearReadCaches(); return stats.getEmployeeStats(first, '2026-12'); }],
  ]) {
    const result = await measure(name, run);
    if (name.includes('dashboard')) { assert.equal(result.value[0].summary.total, 300); assert.equal(result.value[1].score, 88.2); }
    const { value, ...metrics } = result; observations.push(metrics);
  }
  const result = { conditions: '300 tasks, 3 pages, 80ms/page synthetic latency, 5ms/read synthetic database latency; same process; no production network', observations };
  if (process.argv[2]) fs.writeFileSync(path.resolve(process.argv[2]), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
})().catch(() => { console.error('Benchmark failed; no sensitive payload logged.'); process.exitCode = 1; });
