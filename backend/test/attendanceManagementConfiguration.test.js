const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const axios = require('axios');
const client = require('../src/integrations/attendance/attendance-management.client');

const production = 'https://ninexero-attendence.onrender.com/api/v1/integration/employees';
const local = 'http://localhost:5001/api/v1/integration/employees';
function environment(t, changes = {}) {
  const values = {
    NODE_ENV: 'development',
    ATTENDANCE_MANAGEMENT_ENABLED: 'true',
    ATTENDANCE_MANAGEMENT_API_BASE_URL: local,
    ATTENDANCE_MANAGEMENT_API_KEY: 'fixture-management-secret',
    ATTENDANCE_API_KEY: 'fixture-read-secret',
    ATTENDANCE_MANAGEMENT_TIMEOUT_MS: '90000',
    ...changes,
  };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}
function adapter(t, handler) {
  const previous = axios.defaults.adapter;
  axios.defaults.adapter = handler;
  t.after(() => { axios.defaults.adapter = previous; });
}

test('the exact localhost management endpoint is accepted only in development', t => {
  environment(t);
  assert.equal(client.config().url, local);
  for (const mode of ['production', 'test', 'staging', undefined]) {
    if (mode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = mode;
    assert.throws(() => client.config(), /invalid ATTENDANCE_MANAGEMENT_API_BASE_URL/);
  }
});

test('production retains its fixed HTTPS endpoint and rejects alternate local addresses', t => {
  environment(t, { NODE_ENV: 'production', ATTENDANCE_MANAGEMENT_API_BASE_URL: production });
  assert.equal(client.config().url, production);
  process.env.NODE_ENV = 'development';
  for (const url of [
    'http://127.0.0.1:5001/api/v1/integration/employees',
    'http://localhost:5000/api/v1/integration/employees',
    'http://localhost:5001/api/v1/integration/attendance',
    local + '?redirect=elsewhere',
    local + '/extra',
    'http://localhost:5001@untrusted.example/api/v1/integration/employees',
    'http://ninexero-attendence.onrender.com/api/v1/integration/employees',
  ]) {
    process.env.ATTENDANCE_MANAGEMENT_API_BASE_URL = url;
    assert.throws(() => client.config(), /configuration error/);
  }
});

test('configuration reports disabled, missing key, shared key and invalid timeout separately', t => {
  environment(t, { ATTENDANCE_MANAGEMENT_ENABLED: 'false' });
  assert.throws(() => client.config(), /disabled in EEP/);
  process.env.ATTENDANCE_MANAGEMENT_ENABLED = 'true';
  delete process.env.ATTENDANCE_MANAGEMENT_API_KEY;
  assert.throws(() => client.config(), /API_KEY is missing/);
  process.env.ATTENDANCE_MANAGEMENT_API_KEY = process.env.ATTENDANCE_API_KEY;
  assert.throws(() => client.config(), /must differ/);
  process.env.ATTENDANCE_MANAGEMENT_API_KEY = 'fixture-management-secret';
  process.env.ATTENDANCE_MANAGEMENT_TIMEOUT_MS = '0';
  assert.throws(() => client.config(), /TIMEOUT_MS must be an integer/);
});

test('isolated read-only adapter sends only the management credential to the configured local endpoint', async t => {
  environment(t);
  adapter(t, async config => {
    assert.equal(config.method, 'get');
    assert.equal(config.url, local + '/status');
    assert.equal(config.headers.get('x-management-api-key'), 'fixture-management-secret');
    assert.equal(config.headers.get('x-api-key'), undefined);
    assert.equal(config.maxRedirects, 0);
    assert.equal(config.params.email, 'fixture@9xero.com');
    return { data: { success: true, employee: null, status: 'not_registered' }, status: 200, headers: {}, config };
  });
  const result = await client.request('GET', '/status', undefined, { email: 'fixture@9xero.com' });
  assert.equal(result.status, 'not_registered');
});

test('connection, rejected credentials, upstream disabled and timeout errors are distinct and sanitized', async t => {
  environment(t);
  const errors = [
    [{ code: 'ECONNREFUSED' }, 502, /Cannot connect/],
    [{ code: 'ENOTFOUND' }, 502, /hostname could not be resolved/],
    [{ response: { status: 401 } }, 503, /credentials were rejected/],
    [{ response: { status: 403 } }, 503, /forbidden/],
    [{ response: { status: 503 } }, 503, /service is disabled or temporarily unavailable/],
    [{ code: 'ECONNABORTED' }, 504, /timed out/],
  ];
  let failure;
  adapter(t, async () => { throw Object.assign(new Error('fixture-management-secret'), failure); });
  for (const [error, status, message] of errors) {
    failure = error;
    await assert.rejects(client.request('GET', '/status'), e => {
      assert.equal(e.statusCode, status);
      assert.match(e.message, message);
      assert.ok(!e.message.includes('fixture-management-secret'));
      return true;
    });
  }
});

test('server loads backend/.env before importing the app regardless of launch directory', () => {
  const backend = path.resolve(__dirname, '..');
  const source = fs.readFileSync(path.join(backend, 'server.js'), 'utf8');
  let loaded = false;
  let options;
  vm.runInNewContext(source, {
    __dirname: backend,
    require(name) {
      if (name === 'path') return path;
      if (name === 'dotenv') return { config(value) { options = value; loaded = true; } };
      if (name === 'mongoose') return {};
      if (name === './src/app') { assert.equal(loaded, true); return {}; }
      if (name === './src/config/db') return () => new Promise(() => {});
      throw new Error('Unexpected import');
    },
    process: { env: {}, on() {} },
    console,
  });
  assert.equal(options.path, path.join(backend, '.env'));
  assert.equal(options.quiet, true);
});
