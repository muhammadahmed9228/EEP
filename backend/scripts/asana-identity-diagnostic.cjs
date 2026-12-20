// Read-only diagnostic. Uses a configured PAT or an unexpired stored OAuth token, never refreshes it.
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });
const axios = require('axios');
const mongoose = require('mongoose');
const { getWorkspaceUsers } = require('../src/integrations/asana/asana.client');
const { normalize, valid } = require('../src/modules/employees/employee.identity');

async function main() {
  const workspace = process.env.ASANA_WORKSPACE_GID;
  if (!/^\d+$/.test(workspace || '') || !process.env.MONGO_URI) throw new Error('Missing configuration');
  await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000 });
  try {
    const db = mongoose.connection.db;
    const oauthCollection = require('../src/integrations/asana/asanaOAuth.model').collection.name;
    const stored = await db.collection(oauthCollection).findOne({ singleton: 'active', expiresAt: { $gt: new Date() } }, { projection: { accessToken: 1 } });
    const token = stored?.accessToken || process.env.ASANA_ACCESS_TOKEN;
    if (!token) throw new Error('No read-only credentials available without refresh');
    const httpClient = axios.create({ baseURL: 'https://app.asana.com/api/1.0', headers: { Authorization: `Bearer ${token}` }, maxRedirects: 0, timeout: 15000 });
    const [members, employees] = await Promise.all([getWorkspaceUsers(workspace, { includeInactive: true, httpClient }), db.collection('users').find({}, { projection: { email: 1, asanaUserGid: 1, asanaWorkspaceGid: 1 } }).toArray()]);
    const active = members.filter(row => row.isActive), guests = active.filter(row => row.isGuest === true);
    const activeGids = new Set(active.map(row => row.gid)), linked = new Set(employees.map(user => user.asanaUserGid).filter(Boolean));
    const domain = normalize(process.env.ASANA_SYNC_EMAIL_DOMAIN).replace(/^@/, '');
    console.log(JSON.stringify({ eepEmployees: employees.length, apiMemberships: members.length, activeMemberships: active.length, activeGuests: guests.length,
      membershipsWithoutEmail: active.filter(row => !valid(normalize(row.email))).length, unknownGuestClassification: active.filter(row => row.isGuest === null).length,
      linkedActiveGuests: guests.filter(row => linked.has(row.gid)).length, activeMatchingGids: active.filter(row => linked.has(row.gid)).length,
      linkedButUnavailable: employees.filter(user => user.asanaUserGid && (!user.asanaWorkspaceGid || user.asanaWorkspaceGid === workspace) && !activeGids.has(user.asanaUserGid)).length,
      excludedByOptionalDomain: domain ? active.filter(row => valid(normalize(row.email)) && !normalize(row.email).endsWith('@' + domain)).length : 0,
      domainFilterConfigured: Boolean(domain), credential: stored?.accessToken ? 'unexpired portal OAuth' : 'configured PAT' }));
  } finally { await mongoose.disconnect(); }
}
main().catch(error => { console.error(JSON.stringify({ status: 'diagnostic unavailable', httpStatus: error.response?.status || error.statusCode || null })); process.exitCode = 1; });
