const test = require('node:test');
const assert = require('node:assert/strict');
test('browser cache deduplicates, clones frozen values, expires and isolates request keys', async () => {
  const { createReadStore, readKey } = await import('../../frontend/src/shared/services/readStore.js');
  let now = 0, calls = 0; const store = createReadStore({ now: () => now });
  const loader = async () => { calls++; return { data: { total: calls } }; };
  const a = readKey('/wes/employees/a', { month: '2026-12' });
  const first = await Promise.all([store.load(a, loader, { ttlMs: 10 }), store.load(a, loader, { ttlMs: 10 })]);
  assert.equal(calls, 1); Object.freeze(first[0].data);
  const cached = await store.load(a, loader, { ttlMs: 10 }); cached.data.total = 99;
  assert.equal((await store.load(a, loader, { ttlMs: 10 })).data.total, 1);
  now = 11; assert.equal(store.peek(a).clientCache.status, 'stale');
  await store.load(a, loader, { ttlMs: 10 }); assert.equal(calls, 2);
  await store.load(readKey('/wes/employees/b', { month: '2026-12' }), loader); assert.equal(calls, 3);
  await store.load(readKey('/wes/employees/a', { month: '2026-11' }), loader); assert.equal(calls, 4);
  store.clear(); assert.equal(store.peek(a), null);
});
test('browser cache never retains rejected work or resurrects an invalidated session', async () => {
  const { createReadStore } = await import('../../frontend/src/shared/services/readStore.js');
  const store = createReadStore(); let release;
  await assert.rejects(store.load('a', async () => { throw new Error('offline'); }));
  const request = store.load('a', () => new Promise(resolve => { release = resolve; }));
  await new Promise(resolve => setImmediate(resolve)); store.clear(); release({ data: 1 }); await request;
  assert.equal(store.peek('a'), null);
});
test('browser retention never extends the server snapshot hard expiry', async () => {
  const { createReadStore } = await import('../../frontend/src/shared/services/readStore.js');
  let now = 0; const store = createReadStore({ now: () => now });
  const result = await store.load('a', async () => ({ data: { data: { cache: { staleUntil: new Date(100).toISOString() } } } }), { ttlMs: 1000, staleMs: 1000 });
  assert.equal(result.clientCache.hardUntil, 100);
  now = 101; assert.equal(store.peek('a'), null);
});
