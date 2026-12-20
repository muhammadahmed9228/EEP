const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const identity = require('../src/modules/employees/employee.identity');
const migration = require('../scripts/employee-identity-migration.cjs');

test('production does not register or execute local test login even with dev settings present', async t => {
  const keys = ['NODE_ENV', 'DEV_TEST_LOGIN_ENABLED', 'DEV_TEST_LOGIN_SECRET'];
  const previous = keys.map(key => [key, process.env[key]]);
  const route = require.resolve('../src/modules/auth/auth.routes');
  t.after(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    delete require.cache[route];
  });
  process.env.NODE_ENV = 'production';
  process.env.DEV_TEST_LOGIN_ENABLED = 'true';
  process.env.DEV_TEST_LOGIN_SECRET = 'test-only-fixture';
  const auth = require('../src/modules/auth/auth.service');
  await assert.rejects(auth.loginWithDevEmail('fixture@example.invalid', 'test-only-fixture'), { statusCode: 404 });
  assert.equal(require(route).stack.some(layer => layer.route?.path === '/dev-email'), false);
  delete require.cache[route];
  process.env.NODE_ENV = 'development';
  assert.equal(require(route).stack.some(layer => layer.route?.path === '/dev-email'), true);
});

test('legacy binding, reviewed separate company binding and pending personal binding are distinct', () => {
  assert.deepEqual(identity.attendanceIdentity({ email: 'USER@9xero.com ' }), { email: 'user@9xero.com', status: 'linked' });
  const linked = { email: 'user@gmail.com', attendanceIdentityEmail: 'user@9xero.com' };
  assert.equal(identity.attendanceIdentity(linked).status, 'identity_review');
  assert.equal(identity.attendanceIdentity({ ...linked, attendanceIdentityReviewedAt: new Date() }).status, 'linked');
  assert.equal(identity.attendanceIdentity({ email: linked.email, attendanceIdentityEmail: linked.email, attendanceIdentityReviewedAt: new Date() }).status, 'pending_integration');
  assert.equal(identity.attendanceIdentity({ email: 'new@9xero.com', identityManaged: true }).status, 'unlinked');
});

test('login ownership, authorization and collision reporting are independent', () => {
  const token = { email: 'fixture@gmail.com', email_verified: true, sub: 'provider-id' };
  assert.ok(identity.authoritativeGoogle(token, token.email));
  assert.equal(identity.authoritativeGoogle({ ...token, email: 'fixture@example.test' }, 'fixture@example.test'), false);
  assert.equal(identity.approved({ status: 'active', eepAccessApproved: false }), false);
  assert.throws(() => identity.assertManager({ role: 'admin' }, { role: 'superadmin' }), /cannot manage/);
  assert.throws(() => identity.assertManager({ role: 'employee' }, { role: 'employee' }), /cannot manage/);
  assert.deepEqual(migration.inspect([{ email: 'fixture@9xero.com' }, { email: 'other@gmail.com', attendanceIdentityEmail: 'Fixture@9xero.com' }]), { scanned: 2, duplicateGroups: 1, nonNormalized: 1 });
});

const replica = process.env.EEP_IDENTITY_TEST_URI;
test('isolated MongoDB: reviewed sync, authentication, attendance history, conflicts, concurrent update and migration rollback', { skip: !replica }, async t => {
  assert.match(replica, /^mongodb:\/\/127\.0\.0\.1:\d+\/eep_identity_test_[a-z0-9]+\?replicaSet=eepidentity$/);
  process.env.EMPLOYEE_IDENTITY_ENABLED = 'true';
  process.env.ASANA_WORKSPACE_GID = '900';
  await mongoose.connect(replica);
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const User = require('../src/modules/users/user.model');
  await User.init();
  const api = require('../src/modules/employees/employee.identity.service');
  const sync = require('../src/modules/employees/employee.asanaSync.service');
  const client = require('../src/integrations/asana/asana.client');
  const auth = require('../src/modules/auth/auth.service');
  const google = require('../src/config/google');
  const attendance = require('../src/modules/attendance/attendance.service');
  const upstream = require('../src/integrations/attendance/attendance.client');
  const hr = await User.create({ name: 'Synthetic HR', email: 'synthetic-hr@gmail.com', role: 'admin' });
  const ceo = await User.create({ name: 'Synthetic CEO', email: 'synthetic-ceo@gmail.com', role: 'superadmin' });
  const existing = await User.create({ name: 'Synthetic employee', email: 'synthetic@9xero.com', asanaUserGid: '101', asanaWorkspaceGid: '900' });
  const inactive = await User.create({ name: 'Synthetic inactive', email: 'synthetic-inactive@gmail.com', status: 'inactive' });
  const goals = mongoose.connection.db.collection('goalplans');
  await goals.insertOne({ employee: existing._id, period: '2026-12', type: 'monthly', goals: [] });
  const collection = mongoose.connection.db.collection('users');
  assert.equal((await migration.run(collection)).indexExists, false);
  await migration.run(collection, 'apply');
  assert.equal((await migration.run(collection, 'apply')).indexExists, true);
  const member = (gid, email) => ({ gid, email, name: 'Synthetic Asana', isGuest: true, isActive: true });
  let fail = false;
  t.mock.method(client, 'getWorkspaceUsers', async () => {
    if (fail) throw new Error('Synthetic partial page');
    return [member('101', 'synthetic-asana@gmail.com'), member('102', 'synthetic-new-asana@gmail.com'), member('103', ''), member('104', 'synthetic-external@gmail.com'), member('105', 'synthetic-ceo-asana@gmail.com')];
  });
  let preview = await sync.previewAsanaSync('900', { actor: hr });
  assert.equal(preview.counts.missingEmail, 1);
  const decisions = [{ gid: '101', action: 'link', employeeId: String(existing._id), revision: 0 }, { gid: '102', action: 'create', loginEmail: 'synthetic-new-login@gmail.com' }, { gid: '103', action: 'link', employeeId: String(inactive._id), revision: 0 }, { gid: '104', action: 'exclude' }];
  await assert.rejects(sync.syncAsanaEmployees('900', ceo, { previewId: preview.previewId, decisions }), /preview/);
  fail = true;
  await assert.rejects(sync.syncAsanaEmployees('900', hr, { previewId: preview.previewId, decisions }), /partial page/);
  assert.equal(await User.countDocuments(), 4);
  fail = false;
  const applied = await sync.syncAsanaEmployees('900', hr, { previewId: preview.previewId, decisions });
  assert.deepEqual(applied, { created: 1, linked: 2, excluded: 1, included: 0, skipped: 0 });
  assert.equal((await sync.syncAsanaEmployees('900', hr, { previewId: preview.previewId, decisions })).skipped, 4);
  const created = await User.findOne({ asanaUserGid: '102' });
  assert.equal(created.eepAccessApproved, false);
  assert.equal(await require('../src/modules/attendanceAccess/attendanceAccess.service').createLifecycle(created, hr, null), null);
  assert.equal((await User.findById(inactive._id)).status, 'inactive');
  assert.equal((await User.findById(existing._id)).email, existing.email);
  preview = await sync.previewAsanaSync('900', { actor: hr });
  assert.equal(preview.users.find(row => row.asanaUserGid === '104').status, 'excluded');
  await assert.rejects(sync.syncAsanaEmployees('900', hr, { previewId: preview.previewId, decisions: [{ gid: '101', action: 'link', employeeId: String(created._id), revision: 0 }] }), /already linked/);
  await assert.rejects(sync.syncAsanaEmployees('900', hr, { previewId: preview.previewId, decisions: [{ gid: '105', action: 'link', employeeId: String(ceo._id), revision: 0 }] }), /cannot manage/);
  const ceoPreview = await sync.previewAsanaSync('900', { actor: ceo });
  await sync.syncAsanaEmployees('900', ceo, { previewId: ceoPreview.previewId, decisions: [{ gid: '105', action: 'link', employeeId: String(ceo._id), revision: 0 }] });
  assert.equal((await User.findById(ceo._id)).role, 'superadmin');
  let token;
  t.mock.method(google, 'verifyIdToken', async () => ({ getPayload: () => token }));
  token = { email: created.email, email_verified: true, sub: 'fixture-created-sub' };
  await assert.rejects(auth.loginWithGoogle('synthetic'), error => error.statusCode === 403);
  await api.updateIdentity(created._id, hr, { revision: 0, approveAccess: true, attendanceEmail: 'synthetic-attendance@gmail.com' });
  assert.equal((await auth.loginWithGoogle('synthetic')).email, created.email);
  token = { email: 'synthetic-unknown@gmail.com', email_verified: true, sub: 'fixture-unknown-sub' };
  await assert.rejects(auth.loginWithGoogle('synthetic'), error => error.statusCode === 403);
  token = { email: ceo.email, email_verified: true, sub: 'fixture-ceo-sub' };
  assert.equal((await auth.loginWithGoogle('synthetic')).role, 'superadmin');
  const reviewed = await api.updateIdentity(existing._id, hr, { revision: 1, attendanceEmail: existing.email, pendingLoginEmail: 'synthetic-new-owner@gmail.com' });
  assert.equal(reviewed.loginEmail, existing.email);
  await assert.rejects(api.updateIdentity(created._id, hr, { revision: 1, pendingLoginEmail: existing.email }), /already in use/);
  token = { email: 'synthetic-new-owner@gmail.com', sub: 'fixture-new-owner-sub', email_verified: true };
  const changed = await auth.loginWithGoogle('synthetic');
  assert.equal(String(changed._id), String(existing._id));
  assert.equal(changed.sessionVersion, 1);
  assert.equal(changed.attendanceIdentityEmail, existing.email);
  assert.equal(await goals.countDocuments({ employee: changed._id }), 1);
  const { ReadCache } = require('../src/utils/readCache');
  const cache = new ReadCache();
  await cache.read('before-identity-change', () => 1, { ttlMs: 60000 });
  t.mock.method(upstream, 'request', async (_route, params) => { assert.equal(params.email, existing.email); throw Error('fixture upstream sentinel'); });
  t.mock.method(upstream, 'allPages', async () => []);
  await assert.rejects(attendance.getMine(changed, '2026-12'), /fixture upstream sentinel/);
  await assert.rejects(attendance.getMine(await User.findById(created._id), '2026-12'), /pending integration/);
  const reusedLogin = await User.create({ name: 'Synthetic new hire', email: existing.email });
  delete process.env.EMPLOYEE_IDENTITY_ENABLED;
  await assert.rejects(attendance.getMine(reusedLogin, '2026-12'), /ambiguous/);
  process.env.EMPLOYEE_IDENTITY_ENABLED = 'true';
  const parallel = await Promise.allSettled([
    api.updateIdentity(changed._id, hr, { revision: 3, personalEmail: 'synthetic-one@gmail.com' }),
    api.updateIdentity(changed._id, hr, { revision: 3, personalEmail: 'synthetic-two@gmail.com' }),
  ]);
  assert.equal(parallel.filter(item => item.status === 'fulfilled').length, 1);
  assert.equal(cache.entries.size, 0);
  await assert.rejects(User.create({ name: 'Duplicate', email: 'duplicate@gmail.com', attendanceIdentityEmail: existing.email }), error => error.code === 11000);
  assert.equal((await migration.run(collection, 'rollback')).indexExists, false);
  assert.equal(await User.countDocuments(), 6);
});
