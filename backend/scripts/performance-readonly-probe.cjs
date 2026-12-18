// Opt-in diagnostic: database reads and upstream GETs only. No OAuth refresh or employee mutation.
const path = require('node:path');
const fs = require('node:fs');
const { performance } = require('node:perf_hooks');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });
const axios = require('axios');
const mongoose = require('mongoose');
const observations = [];
async function timed(label, action) {
  const start = performance.now();
  try { const result = await action(); observations.push({ label, durationMs: Math.round(performance.now() - start), status: 'ok', ...(result || {}) }); }
  catch (error) { observations.push({ label, durationMs: Math.round(performance.now() - start), status: 'failed', httpStatus: error.response?.status || null, code: /^[A-Z_]+$/.test(error.code || '') ? error.code : 'REDACTED_ERROR' }); }
}
(async () => {
  let identity;
  if (process.env.MONGO_URI) {
    await timed('database connection (no index creation)', async () => { await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000 }); });
    if (mongoose.connection.readyState === 1) {
      const users = mongoose.connection.db.collection('users');
      await timed('employee read first', async () => { identity = await users.findOne({ status: 'active', asanaUserGid: { $type: 'string', $ne: '' } }, { projection: { _id: 1, asanaUserGid: 1 } }); });
      await timed('employee directory read warm', async () => { await users.find({ status: 'active' }, { projection: { _id: 1, name: 1, department: 1 } }).sort({ name: 1, _id: 1 }).limit(100).toArray(); });
      await timed('directory explain', async () => { const result = await users.find({ status: 'active' }).sort({ name: 1, _id: 1 }).limit(100).explain('executionStats'); return { executionMs: result.executionStats.executionTimeMillis, documentsExamined: result.executionStats.totalDocsExamined, keysExamined: result.executionStats.totalKeysExamined }; });
    }
  }
  for (let i = 0; i < 2; i++) await timed(`local EEP health ${i ? 'repeat' : 'first'}`, async () => { const r = await axios.get('http://127.0.0.1:5000/api/v1/health', { timeout: 5000, maxRedirects: 0 }); return { httpStatus: r.status }; });
  const attendanceBase = 'https://ninexero-attendence.onrender.com/api/v1/integration/attendance';
  if (process.env.ATTENDANCE_API_KEY && (process.env.ATTENDANCE_API_BASE_URL || attendanceBase).replace(/\/$/, '') === attendanceBase) {
    for (let i = 0; i < 2; i++) await timed(`attendance GET today ${i ? 'repeat' : 'first'}`, async () => { const r = await axios.get(attendanceBase + '/today', { headers: { 'x-api-key': process.env.ATTENDANCE_API_KEY }, timeout: 45000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024 }); return { httpStatus: r.status }; });
  }
  if (identity && process.env.ASANA_ACCESS_TOKEN && process.env.ASANA_WORKSPACE_GID && (!process.env.ASANA_BASE_URL || process.env.ASANA_BASE_URL === 'https://app.asana.com/api/1.0')) {
    for (let i = 0; i < 2; i++) await timed(`Asana GET tasks one page ${i ? 'repeat' : 'first'}`, async () => { const r = await axios.get('https://app.asana.com/api/1.0/tasks', { headers: { Authorization: `Bearer ${process.env.ASANA_ACCESS_TOKEN}` }, params: { workspace: process.env.ASANA_WORKSPACE_GID, assignee: identity.asanaUserGid, completed_since: '2000-01-01T00:00:00.000Z', limit: 100, opt_fields: 'gid,name,completed,completed_at,due_on,due_at,permalink_url' }, timeout: 30000, maxRedirects: 0 }); return { httpStatus: r.status }; });
  } else observations.push({ label: 'Asana direct timing', status: 'not measured', reason: 'No usable PAT and identity available; OAuth refresh intentionally not attempted' });
  await mongoose.disconnect();
  const output = { note: 'Read-only live diagnostic; first request does not establish a Render cold start. No identities, payloads or secrets recorded.', observations };
  if (process.argv[2]) fs.writeFileSync(path.resolve(process.argv[2]), JSON.stringify(output, null, 2));
  console.log(JSON.stringify(output, null, 2));
})().catch(async () => { await mongoose.disconnect().catch(() => {}); console.error('Read-only probe failed; details suppressed to protect credentials.'); process.exitCode = 1; });
