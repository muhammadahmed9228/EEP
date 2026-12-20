const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../users/user.model');
const client = require('../../integrations/asana/asana.client');
const audit = require('../audit/audit.service');
const ApiError = require('../../utils/ApiError');
const databaseError = require('../../utils/databaseError');
const { clearReadCaches } = require('../../utils/readCache');
const { enabled, requireEnabled, normalize, valid, company, assertManager } = require('./employee.identity');

const exclusions = mongoose.model('AsanaEmployeeExclusion', new mongoose.Schema({ _id: String }, { timestamps: true }));
const readFields = 'name email companyEmail personalEmail asanaEmail asanaUserGid asanaWorkspaceGid status role identityRevision';
const previews = new Map();
const previewTTL = 10 * 60 * 1000;

function configuredWorkspace(gid) {
  const configured = process.env.ASANA_WORKSPACE_GID;
  if (!configured || !/^\d+$/.test(configured)) throw new ApiError(503, 'ASANA_WORKSPACE_GID is not configured');
  if (gid !== configured) throw new ApiError(400, 'Only the configured Asana workspace can be synchronized');
  return configured;
}

function buildRows(gid, memberships, employees, excluded = new Set()) {
  const byGid = new Map(), byEmail = new Map(), counts = new Map();
  for (const employee of employees) {
    if (employee.asanaUserGid) byGid.set(employee.asanaUserGid, employee);
    const emails = new Set([employee.email, employee.companyEmail, employee.personalEmail, employee.asanaEmail].map(normalize).filter(valid));
    for (const email of emails) byEmail.set(email, [...(byEmail.get(email) || []), employee]);
  }
  for (const row of memberships.filter(row => row.isActive)) {
    const email = normalize(row.email);
    if (valid(email)) counts.set(email, (counts.get(email) || 0) + 1);
  }
  const visible = new Set();
  const rows = memberships.map(member => {
    const id = String(member.gid), email = normalize(member.email), linked = byGid.get(id);
    const candidates = byEmail.get(email) || [];
    visible.add(id);
    const conflict = counts.get(email) > 1 || candidates.length > 1 || (linked && linked.asanaWorkspaceGid && linked.asanaWorkspaceGid !== gid) ||
      candidates.some(candidate => linked ? String(candidate._id) !== String(linked._id) : candidate.asanaUserGid && candidate.asanaUserGid !== id);
    let status = linked ? 'linked' : candidates.length ? 'needs_review' : valid(email) ? 'unlinked' : 'missing_email';
    if (!member.isActive) status = 'unavailable';
    else if (excluded.has(id)) status = 'excluded';
    else if (conflict) status = 'conflict';
    return { asanaUserGid: id, name: member.name, email: valid(email) ? email : '', isGuest: member.isGuest ?? null, isAdmin: member.isAdmin ?? null,
      status, active: member.isActive, companyEmail: company(email), mongoUserId: linked ? String(linked._id) : null,
      suggestedEmployeeId: candidates.length === 1 ? String(candidates[0]._id) : null,
      emailChanged: Boolean(linked?.asanaEmail && valid(email) && normalize(linked.asanaEmail) !== email),
    };
  });
  for (const employee of employees.filter(employee => employee.asanaWorkspaceGid === gid && employee.asanaUserGid && !visible.has(employee.asanaUserGid))) {
    rows.push({ asanaUserGid: employee.asanaUserGid, name: employee.name, email: '', status: 'unavailable', active: false, mongoUserId: String(employee._id) });
  }
  return rows;
}

async function previewAsanaSync(gid, { actor } = {}) {
  configuredWorkspace(gid);
  const [members, employees, exclusionsList] = await Promise.all([
    client.getWorkspaceUsers(gid, { includeInactive: true }), User.find({}).select(readFields).lean(),
    enabled() ? exclusions.find({ _id: { $gte: `${gid}:`, $lt: `${gid};` } }).lean() : [],
  ]);
  const rows = buildRows(gid, members, employees, new Set(exclusionsList.map(item => item._id.split(':')[1])));
  const token = randomUUID();
  if (actor && enabled()) {
    const expiresAt = Date.now() + previewTTL;
    for (const [key, value] of previews) if (value.expiresAt <= Date.now()) previews.delete(key);
    if (previews.size >= 20) previews.delete(previews.keys().next().value);
    previews.set(token, { gid, actor: String(actor._id), expiresAt, rows: new Map(rows.map(row => [row.asanaUserGid, row])) });
  }
  const count = predicate => rows.filter(predicate).length;
  return { total: members.length, users: rows, previewId: enabled() && actor ? token : null,
    counts: { linked: count(row => row.status === 'linked'), newCompany: count(row => row.status === 'unlinked' && row.companyEmail),
      newPersonal: count(row => row.status === 'unlinked' && !row.companyEmail), unlinked: count(row => row.active && !row.mongoUserId && row.status !== 'excluded'),
      conflicts: count(row => row.status === 'conflict'), review: count(row => ['needs_review', 'conflict'].includes(row.status) || row.emailChanged),
      unavailable: count(row => row.status === 'unavailable'), missingEmail: count(row => row.active && !row.email), excluded: count(row => row.status === 'excluded') },
  };
}

function validateDecision(decision, snapshot) {
  if (!decision || typeof decision.gid !== 'string' || !/^\d+$/.test(decision.gid) || !['link', 'create', 'exclude', 'include'].includes(decision.action)) throw new ApiError(400, 'Invalid synchronization decision');
  const row = snapshot.rows.get(decision.gid);
  if (!row?.active) throw new ApiError(409, 'This Asana membership is unavailable');
  if (decision.action === 'link' && (!mongoose.isObjectIdOrHexString(decision.employeeId) || !Number.isSafeInteger(decision.revision))) throw new ApiError(400, 'Select a reviewed employee identity');
  if (['link', 'create'].includes(decision.action) && row.status === 'excluded') throw new ApiError(409, 'Include the excluded account before applying a link');
  if (decision.action === 'create' && (row.status !== 'unlinked' || !row.name || !valid(normalize(decision.loginEmail)))) throw new ApiError(409, 'Create only for an unambiguous account with an explicit EEP email');
  return row;
}

async function sync(gid, actor, { previewId, decisions } = {}) {
  requireEnabled();
  configuredWorkspace(gid);
  const snapshot = previews.get(previewId);
  if (!snapshot || snapshot.actor !== String(actor._id) || snapshot.gid !== gid || snapshot.expiresAt <= Date.now()) throw new ApiError(409, 'Refresh the Asana preview before applying');
  if (!Array.isArray(decisions) || !decisions.length || decisions.length > 50 || new Set(decisions.map(item => item?.gid)).size !== decisions.length) throw new ApiError(400, 'Review between 1 and 50 different accounts');
  const review = decisions.map(decision => ({ decision, row: validateDecision(decision, snapshot) }));
  if (new Set(decisions.filter(item => item.action === 'link').map(item => item.employeeId)).size !== decisions.filter(item => item.action === 'link').length) throw new ApiError(409, 'Select each target employee at most once');
  const fresh = new Map((await client.getWorkspaceUsers(gid, { includeInactive: true })).map(member => [String(member.gid), member]));
  const freshEmailCounts = new Map();
  for (const member of fresh.values()) if (member.isActive && valid(normalize(member.email))) {
    const email = normalize(member.email);
    freshEmailCounts.set(email, (freshEmailCounts.get(email) || 0) + 1);
  }
  for (const { row } of review) {
    const member = fresh.get(row.asanaUserGid);
    if (!member?.isActive || (valid(normalize(member.email)) ? normalize(member.email) : '') !== row.email ||
      (member.isGuest ?? null) !== row.isGuest || (member.isAdmin ?? null) !== row.isAdmin || member.name !== row.name) {
      throw new ApiError(409, 'Asana membership changed. Refresh the preview.');
    }
  }
  if (review.some(({ decision, row }) => decision.action === 'create' && freshEmailCounts.get(row.email) !== 1)) throw new ApiError(409, 'Asana email became ambiguous. Refresh the preview.');
  try {
    const result = await mongoose.connection.transaction(async session => {
      const totals = { created: 0, linked: 0, excluded: 0, included: 0, skipped: 0 };
      for (const { decision, row } of review) {
        const exclusionId = `${gid}:${decision.gid}`;
        if (decision.action === 'exclude' || decision.action === 'include') {
          const change = decision.action === 'exclude' ? await exclusions.updateOne({ _id: exclusionId }, { $setOnInsert: { _id: exclusionId } }, { session, upsert: true }) : await exclusions.deleteOne({ _id: exclusionId }, { session });
          if (change.upsertedCount || change.deletedCount) {
            totals[decision.action === 'exclude' ? 'excluded' : 'included']++;
            await audit.createLog({ actor, action: 'EMPLOYEES_IMPORTED', metadata: { source: 'employee_identity', event: `ASANA_${decision.action.toUpperCase()}`, workspaceGid: gid, asanaUserGid: decision.gid }, session });
          } else totals.skipped++;
          continue;
        }
        if (await exclusions.exists({ _id: exclusionId }).session(session)) throw new ApiError(409, 'This Asana account was excluded. Refresh the preview.');
        const owner = await User.findOne({ asanaUserGid: decision.gid }).session(session);
        const accountType = row.isGuest === true ? 'guest' : row.isAdmin === true ? 'admin' : row.isGuest === false ? 'member' : null;
        const fields = { asanaUserGid: decision.gid, asanaWorkspaceGid: gid, asanaSyncStatus: 'Linked', asanaAccountType: accountType, ...(row.email ? { asanaEmail: row.email } : {}) };
        let user;
        if (decision.action === 'create') {
          const email = normalize(decision.loginEmail);
          if (owner?.email === email && owner.identityManaged && owner.asanaWorkspaceGid === gid) { totals.skipped++; continue; }
          if (owner || await User.exists({ $or: [{ email }, { companyEmail: email }, { personalEmail: email }, { asanaEmail: row.email }, { email: row.email }] }).session(session)) throw new ApiError(409, 'An employee now matches this account. Refresh and link the existing employee.');
          [user] = await User.create([{ ...fields, name: row.name, email, role: 'employee', status: 'active', eepAccessApproved: false, identityManaged: true, asanaLastSyncedAt: new Date() }], { session });
          totals.created++;
        } else {
          user = await User.findById(decision.employeeId).session(session);
          if (!user) throw new ApiError(404, 'Employee not found');
          assertManager(actor, user);
          if ((owner && String(owner._id) !== String(user._id)) || (user.asanaUserGid && user.asanaUserGid !== decision.gid) || (user.asanaWorkspaceGid && user.asanaWorkspaceGid !== gid)) throw new ApiError(409, 'A different Asana identity is already linked');
          if (Object.entries(fields).every(([key, value]) => user[key] === value)) { totals.skipped++; continue; }
          if ((user.identityRevision || 0) !== decision.revision) throw new ApiError(409, 'Employee identity changed. Review the current record.');
          user.set({ ...fields, asanaLastSyncedAt: new Date(), identityRevision: (user.identityRevision || 0) + 1 });
          await user.save({ session });
          totals.linked++;
        }
        await audit.createLog({ actor, action: 'EMPLOYEES_IMPORTED', targetId: user._id, metadata: { source: 'employee_identity', event: `ASANA_${decision.action.toUpperCase()}`, workspaceGid: gid, asanaUserGid: decision.gid, fields: Object.keys(fields) }, session });
      }
      return totals;
    });
    clearReadCaches();
    return result;
  } catch (error) { throw databaseError(error); }
}

async function getAsanaWorkspaces() {
  const gid = configuredWorkspace(process.env.ASANA_WORKSPACE_GID);
  return (await client.getWorkspaces()).filter(workspace => String(workspace.gid) === gid);
}

module.exports = { getAsanaWorkspaces, previewAsanaSync, syncAsanaEmployees: sync, importAndSyncAsanaEmployees: sync, buildRows };
