const test = require('node:test');
const assert = require('node:assert/strict');
const { clearReadCaches } = require('../src/utils/readCache');

test('real statistics service shares pages and rechecks employee identity before every cached read', async t => {
  process.env.ASANA_WORKSPACE_GID = '12345';
  const User = require('../src/modules/users/user.model');
  const tokens = require('../src/integrations/asana/asana.token');
  const axios = require('axios');
  let active = true, linked = true, malformed = false, requests = 0;
  t.mock.method(User, 'findById', id => ({ select() { return this; }, lean: async () => ({ _id: id, name: 'Fixture', email: 'fixture@example.invalid', status: active ? 'active' : 'inactive', asanaUserGid: linked ? id : null }) }));
  t.mock.method(tokens, 'getAccessToken', async () => 'fixture-token');
  t.mock.method(axios, 'create', () => ({ async get(_url, { params }) { requests++; await new Promise(resolve => setImmediate(resolve)); return { data: { data: [{ gid: params.assignee, name: malformed ? null : 'Fixture', completed: false, due_on: '2026-12-10' }] } }; } }));
  const stats = require('../src/modules/asanaStats/asanaStats.service');
  const id = '000000000000000000000001';
  const results = await Promise.all(Array.from({ length: 5 }, () => stats.getEmployeeStats(id, '2026-12')));
  assert.equal(requests, 1); assert.ok(results.every(result => result.summary.total === 1));
  await stats.getEmployeeStats(id, '2026-11'); assert.equal(requests, 1);
  active = false; await assert.rejects(stats.getEmployeeStats(id, '2026-12'), /Active employee/); assert.equal(requests, 1);
  active = true; linked = false; await assert.rejects(stats.getEmployeeStats(id, '2026-12'), /not linked/);
  linked = true; await stats.getEmployeeStats('000000000000000000000002', '2026-12'); assert.equal(requests, 2);
  clearReadCaches(); await stats.getEmployeeStats(id, '2026-12'); assert.equal(requests, 3);
  clearReadCaches(); malformed = true;
  await assert.rejects(stats.getEmployeeStats(id, '2026-12'), /Invalid Asana task fields/);
  await assert.rejects(stats.getEmployeeStats(id, '2026-12'), /Invalid Asana task fields/);
  assert.equal(requests, 5);
});

test('access-status reads use at most two batches concurrently, validate every response, and are never cached', async () => {
  const { statuses } = require('../src/integrations/attendance/attendance-management.client');
  const emails = Array.from({ length: 42 }, (_, i) => `fixture${i}@example.invalid`);
  let active = 0, max = 0, calls = 0;
  const requestFn = async (_method, _path, body) => { calls++; active++; max = Math.max(max, active); await new Promise(resolve => setTimeout(resolve, 5)); active--; return { success: true, data: body.emails.map(email => ({ email, employee: null })) }; };
  assert.equal((await statuses(emails, { requestFn })).size, 42);
  assert.equal(calls, 5); assert.equal(max, 2);
  await statuses(emails, { requestFn }); assert.equal(calls, 10);
  await assert.rejects(statuses(emails, { requestFn: async () => ({ success: true, data: [] }) }), /Invalid attendance status/);
});
test('concurrent token acquisition coalesces; a failed acquisition can be retried', async t => {
  const tokens = require('../src/integrations/asana/asana.token');
  const OAuth = require('../src/integrations/asana/asanaOAuth.model');
  tokens.clearCache(); process.env.ASANA_ACCESS_TOKEN = 'synthetic-token';
  let calls = 0, fail = true;
  t.mock.method(OAuth, 'findOne', async () => { calls++; await new Promise(resolve => setImmediate(resolve)); if (fail) throw new Error('Synthetic database unavailable'); return null; });
  const failed = await Promise.allSettled(Array.from({ length: 5 }, () => tokens.getAccessToken()));
  assert.ok(failed.every(result => result.status === 'rejected')); assert.equal(calls, 1);
  fail = false;
  assert.deepEqual(await Promise.all(Array.from({ length: 5 }, () => tokens.getAccessToken())), Array(5).fill('synthetic-token'));
  assert.equal(calls, 2);
});
