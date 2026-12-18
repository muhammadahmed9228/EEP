const test = require('node:test');
const assert = require('node:assert/strict');
const { ReadCache, clearReadCaches, invalidateAfterMutation } = require('../src/utils/readCache');
const { EventEmitter } = require('node:events');
const tick = () => new Promise(resolve => setImmediate(resolve));

test('identical concurrent requests coalesce; keys isolate employees and periods', async () => {
  const cache = new ReadCache(); let calls = 0;
  const load = async () => { calls++; await tick(); return { count: calls }; };
  const first = await Promise.all(Array.from({ length: 10 }, () => cache.read('employee-a:2026-12', load, { ttlMs: 100 })));
  assert.equal(calls, 1); assert.ok(first.every(result => result.value.count === 1));
  await cache.read('employee-b:2026-12', load, { ttlMs: 100 });
  await cache.read('employee-a:2026-11', load, { ttlMs: 100 });
  assert.equal(calls, 3);
});
test('TTL, bounded stale refresh, temporary failures and hard expiry', async () => {
  let time = 0, calls = 0, fail = false;
  const cache = new ReadCache({ now: () => time });
  const load = async () => { calls++; if (fail) throw new Error('temporary'); return calls; };
  assert.equal((await cache.read('a', load, { ttlMs: 100, staleMs: 100 })).value, 1);
  time = 50; assert.equal((await cache.read('a', load, { ttlMs: 100, staleMs: 100 })).cache.status, 'hit');
  time = 101; const previous = await cache.read('a', load, { ttlMs: 100, staleMs: 100 });
  assert.equal(previous.value, 1); assert.equal(previous.cache.status, 'stale'); await tick();
  assert.equal((await cache.read('a', load, { ttlMs: 100, staleMs: 100 })).value, 2);
  fail = true; time = 202; assert.equal((await cache.read('a', load, { ttlMs: 100, staleMs: 100 })).value, 2); await tick();
  time = 302; await assert.rejects(cache.read('a', load, { ttlMs: 100, staleMs: 100 }), /temporary/);
  fail = false; assert.equal((await cache.read('a', load, { ttlMs: 100 })).value, 5);
});
test('rejections never become permanent cached promises; auth failure removes stale snapshots', async () => {
  let time = 0;
  const cache = new ReadCache({ now: () => time });
  await assert.rejects(cache.read('a', async () => { throw new Error('bad'); }, { ttlMs: 10 }));
  assert.equal((await cache.read('a', async () => 1, { ttlMs: 10, staleMs: 100 })).value, 1);
  time = 11;
  await cache.read('a', async () => { const error = new Error('denied'); error.upstreamAuthFailure = true; throw error; }, { ttlMs: 10, staleMs: 100 });
  await tick(); assert.equal(cache.entries.size, 0);
});
test('invalidation fences old in-flight results and only successful mutations invalidate', async () => {
  const cache = new ReadCache(); let release;
  const first = cache.read('a', () => new Promise(resolve => { release = resolve; }), { ttlMs: 100 });
  await tick(); clearReadCaches(); release(1); await first; assert.equal(cache.entries.size, 0);
  await cache.read('a', async () => 2, { ttlMs: 100 });
  for (const [method, status, size] of [['GET',200,1], ['PATCH',403,1], ['PATCH',200,0]]) {
    const res = new EventEmitter(); res.statusCode = status;
    invalidateAfterMutation({ method, originalUrl: '/api/v1/employees/fixture' }, res, () => {}); res.emit('finish'); assert.equal(cache.entries.size, size);
  }
});
test('entry count, byte budget and pending work are bounded', async () => {
  const cache = new ReadCache({ maxEntries: 2, maxBytes: 30 });
  for (const key of ['a','b','c']) await cache.read(key, async () => 'small', { ttlMs: 100 });
  assert.equal(cache.entries.size, 2); assert.ok(cache.bytes <= 30);
  await cache.read('large', async () => 'x'.repeat(100), { ttlMs: 100 });
  assert.equal(cache.entries.has('large'), false);
  let release;
  const blocked = new ReadCache({ maxEntries: 1 });
  const pending = blocked.read('a', () => new Promise(resolve => { release = resolve; }), { ttlMs: 100 });
  await tick();
  await assert.rejects(blocked.read('b', async () => 2, { ttlMs: 100 }), error => error.statusCode === 503);
  release(1); await pending;
});
test('caller can retain bounded freshness metadata while waiting for a fresh expired snapshot', async () => {
  let time = 0; const cache = new ReadCache({ now: () => time });
  await cache.read('a', async () => 1, { ttlMs: 100, staleMs: 100, serveStale: false });
  time = 101;
  const result = await cache.read('a', async () => 2, { ttlMs: 100, staleMs: 100, serveStale: false });
  assert.equal(result.value, 2); assert.equal(result.cache.status, 'miss');
});
