const test = require('node:test');
const assert = require('node:assert/strict');
const { request } = require('../src/integrations/asana/asana.transport');
test('Asana reads have bounded concurrency without truncating queued datasets', async () => {
  let active = 0, maximum = 0, completed = 0;
  const results = await Promise.all(Array.from({ length: 12 }, (_, index) => request(async () => {
    active++; maximum = Math.max(maximum, active);
    await new Promise(resolve => setTimeout(resolve, 5)); active--; completed++; return index;
  })));
  assert.equal(maximum, 4); assert.equal(completed, 12); assert.equal(results.length, 12);
});
test('Retry-After prevents additional upstream calls until cooldown ends', async t => {
  let time = 10000, called = false;
  t.mock.method(Date, 'now', () => time);
  await assert.rejects(request(async () => { const error = new Error('rate limit'); error.response = { status: 429, headers: { 'retry-after': '2' } }; throw error; }));
  await assert.rejects(request(async () => { called = true; }), error => error.statusCode === 503);
  assert.equal(called, false);
  time = 12001; await request(async () => { called = true; }); assert.equal(called, true);
});
