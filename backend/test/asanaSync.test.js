const test = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/modules/employees/employee.asanaSync.service');
const client = require('../src/integrations/asana/asana.client');

test('review displays Asana guests, changed addresses, ambiguous matches and missing emails', () => {
  const member = (gid, email, guest = true) => ({ gid, email, name: 'Fixture', isGuest: guest, isActive: true });
  const rows = service.buildRows('10', [member('1', 'new@gmail.com'), member('2', 'same@gmail.com', false), member('3', 'same@gmail.com'), member('4', '')], [
    { _id: 'eep1', asanaUserGid: '1', asanaWorkspaceGid: '10', asanaEmail: 'old@gmail.com' },
    { _id: 'eep2', asanaUserGid: '9', asanaWorkspaceGid: '10', email: 'absent@example.test' },
  ]);
  assert.deepEqual(rows.map(row => row.status), ['linked', 'conflict', 'conflict', 'missing_email', 'unavailable']);
  assert.equal(rows[0].emailChanged, true);
  assert.equal(rows[1].isGuest, false);
});

test('membership pagination retains optional fields and rejects partial or duplicate responses', async () => {
  const proxy = { get: async (_url, { params }) => ({ data: params.offset
    ? { data: [{ user: { gid: '2', name: 'Fixture' }, is_active: true }], next_page: null }
    : { data: [{ user: { gid: '1' }, is_active: true, is_guest: true }], next_page: { offset: 'next' } } }) };
  const rows = await client.getWorkspaceUsers('10', { httpClient: proxy });
  assert.deepEqual(rows.map(row => [row.gid, row.isGuest, row.email]), [['1', true, ''], ['2', null, '']]);
  await assert.rejects(client.getWorkspaceUsers('10', { httpClient: { get: async () => ({ data: { next_page: null } }) } }), /Incomplete/);
  await assert.rejects(client.getWorkspaceUsers('10', { httpClient: { get: async () => ({ data: { data: [{ user: { gid: '1' }, is_active: true }], next_page: { offset: 'repeat' } } }) } }), /pagination/);
});

test('legacy bulk requests cannot apply without feature authorization and reviewed decisions', async () => {
  process.env.ASANA_WORKSPACE_GID = '10';
  delete process.env.EMPLOYEE_IDENTITY_ENABLED;
  await assert.rejects(service.syncAsanaEmployees('10', { _id: 'hr' }), /disabled/);
  process.env.EMPLOYEE_IDENTITY_ENABLED = 'true';
  await assert.rejects(service.syncAsanaEmployees('10', { _id: 'hr' }), /preview/);
});
