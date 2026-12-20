const mongoose = require('mongoose');
const User = require('../users/user.model');
const Operation = require('../attendanceAccess/attendanceAccess.model');
const Audit = require('../audit/audit.model');
const audit = require('../audit/audit.service');
const ApiError = require('../../utils/ApiError');
const databaseError = require('../../utils/databaseError');
const { clearReadCaches } = require('../../utils/readCache');
const { requireEnabled, enabled, normalize, valid, company, attendanceIdentity, attendanceOwners, approved, assertManager, authoritativeGoogle } = require('./employee.identity');

const changedFields = ['companyEmail', 'personalEmail', 'attendanceEmail', 'pendingLoginEmail', 'approveAccess'];
const revision = user => user.identityRevision || 0;
const indexName = 'unique_attendance_identity';
const snapshot = user => ({
  employeeId: String(user._id), loginEmail: user.email, companyEmail: user.companyEmail ?? (company(user.email) ? user.email : ''),
  personalEmail: user.personalEmail || '', attendanceEmail: attendanceIdentity(user).email,
  attendanceStatus: attendanceIdentity(user).status, asanaEmail: user.asanaEmail || '', asanaUserGid: user.asanaUserGid || null,
  asanaWorkspaceGid: user.asanaWorkspaceGid || null, loginVerified: Boolean(user.loginEmailVerifiedAt || user.googleSub),
  eepApproved: user.eepAccessApproved !== false, pendingLoginEmail: user.pendingLoginEmail || '',
  pendingLoginExpiresAt: user.pendingLoginExpiresAt || null, revision: revision(user),
});

async function getTarget(id, actor, session) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new ApiError(400, 'Invalid employee ID');
  const user = await User.findById(id).session(session || null);
  if (!user) throw new ApiError(404, 'Employee not found');
  assertManager(actor, user);
  return user;
}

async function getIdentity(id, actor) {
  requireEnabled();
  const user = await getTarget(id, actor);
  const history = await Audit.find({ 'target.id': user._id, 'metadata.source': 'employee_identity' })
    .select('createdAt metadata.event metadata.fields actor.name').sort({ createdAt: -1 }).limit(20).lean();
  return { ...snapshot(user), history: history.map(log => ({ at: log.createdAt, event: log.metadata.event, fields: log.metadata.fields, by: log.actor?.name })) };
}

async function getAttendanceAccess(id, actor) {
  requireEnabled();
  const user = await getTarget(id, actor);
  const v2 = require('../../integrations/attendance/attendance-v2.client');
  if (v2.enabled() && user.attendanceEmployeeId) {
    const remote = (await v2.directory()).find(row => row.employeeRef === String(user._id));
    if (!remote || remote.employeeId !== user.attendanceEmployeeId) throw new ApiError(409, 'Attendance association requires reconciliation');
    return { status: remote.pendingEmail ? 'replacement_pending' : remote.status, verified: remote.verified };
  }
  const identity = attendanceIdentity(user);
  if (identity.status !== 'linked') return { status: identity.status, verified: null };
  if (await User.countDocuments(attendanceOwners(identity.email)) !== 1) return { status: 'identity_review', verified: null };
  const client = require('../../integrations/attendance/attendance-management.client');
  const remote = (await client.statuses([identity.email])).get(identity.email);
  return { status: remote?.status || 'not_registered', verified: remote?.verified ?? null };
}

function emailValue(value, field) {
  if (typeof value !== 'string') throw new ApiError(400, `Invalid ${field}`);
  const email = normalize(value);
  if (email && !valid(email)) throw new ApiError(400, `Invalid ${field}`);
  return email;
}

async function changeAttendance(user, email, session) {
  if (!email) throw new ApiError(400, 'Enter an attendance email to review');
  const previous = attendanceIdentity(user).email;
  if (previous && email !== previous) throw new ApiError(409, 'The current Attendance API cannot transfer historical ownership. Review the retained binding.');
  const indexes = await User.collection.indexes();
  if (!indexes.some(index => index.name === indexName && index.unique && index.key.attendanceIdentityEmail === 1 && index.partialFilterExpression?.attendanceIdentityEmail?.$type === 'string')) {
    throw new ApiError(503, 'Run the employee identity migration before reviewing an attendance binding');
  }
  if (await Operation.exists({ employee: user._id, state: { $in: ['pending', 'uncertain'] } }).session(session)) throw new ApiError(409, 'Resolve the pending Attendance operation before reviewing this binding');
  const escaped = '^' + email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
  const matches = await User.exists({ _id: { $ne: user._id }, $or: [
    { attendanceIdentityEmail: { $regex: escaped, $options: 'i' } },
    { email: { $regex: escaped, $options: 'i' }, attendanceIdentityEmail: null, identityManaged: { $ne: true } },
  ] }).session(session);
  if (matches) throw new ApiError(409, 'Attendance identity is already reserved');
  user.attendanceIdentityEmail = email;
  user.attendanceIdentityReviewedAt = new Date();
  user.attendanceIdentityReviewRequired = false;
}

async function updateIdentity(id, actor, input) {
  requireEnabled();
  if (!input || !Number.isSafeInteger(input.revision) || Object.keys(input).some(key => key !== 'revision' && !changedFields.includes(key))) throw new ApiError(400, 'Invalid identity update');
  const fields = changedFields.filter(key => Object.hasOwn(input, key));
  if (!fields.length) throw new ApiError(400, 'Select at least one identity change');
  try {
    const result = await mongoose.connection.transaction(async session => {
      const user = await getTarget(id, actor, session);
      if (revision(user) !== input.revision) throw new ApiError(409, 'Identity changed. Reload and review again.');
      for (const field of fields) {
        if (field === 'approveAccess') {
          if (input[field] !== true || user.status !== 'active') throw new ApiError(409, 'Only active employees can be approved');
          user.eepAccessApproved = true;
          continue;
        }
        const email = emailValue(input[field], field);
        if (field === 'companyEmail' && email && !company(email)) throw new ApiError(400, 'Enter a 9Xero company email');
        if (field === 'personalEmail' && company(email)) throw new ApiError(400, 'Enter a personal email');
        if (field === 'attendanceEmail') await changeAttendance(user, email, session);
        else if (field === 'pendingLoginEmail') {
          if (email === user.email) throw new ApiError(400, 'Enter a different login email');
          if (email && await User.exists({ _id: { $ne: user._id }, email }).session(session)) throw new ApiError(409, 'Login email is already in use');
          user.pendingLoginEmail = email || undefined;
          user.pendingLoginExpiresAt = email ? new Date(Date.now() + 24 * 60 * 60 * 1000) : undefined;
        } else user[field] = email;
      }
      user.identityRevision = revision(user) + 1;
      await user.save({ session });
      await audit.createLog({ actor, targetId: user._id, action: 'EMPLOYEE_UPDATED', metadata: { source: 'employee_identity', event: 'IDENTITY_REVIEWED', fields }, session });
      return snapshot(user);
    });
    clearReadCaches();
    return result;
  } catch (error) { throw databaseError(error); }
}

async function confirmGoogleReplacement(email, payload) {
  if (!enabled() || !authoritativeGoogle(payload, email)) return null;
  try {
    const user = await mongoose.connection.transaction(async session => {
      const pending = await User.find({ pendingLoginEmail: email, pendingLoginExpiresAt: { $gt: new Date() } }).limit(2).select('+sessionVersion').session(session);
      if (pending.length !== 1 || !approved(pending[0])) return null;
      const target = pending[0];
      const previous = attendanceIdentity(target);
      if (previous.email && !target.attendanceIdentityEmail) throw new ApiError(409, 'HR must review and pin the existing attendance binding before changing login');
      if (previous.status === 'linked' && target.attendanceIdentityEmail && !target.attendanceIdentityReviewedAt) throw new ApiError(409, 'HR must review the existing attendance binding before changing login');
      const set = { email, googleSub: payload.sub, loginEmailVerifiedAt: new Date(), lastLoginAt: new Date() };
      if (payload.picture) set.picture = payload.picture;
      const saved = await User.findOneAndUpdate({ _id: target._id, pendingLoginEmail: email, pendingLoginExpiresAt: { $gt: new Date() }, status: 'active', eepAccessApproved: { $ne: false } }, {
        $set: set, $unset: { pendingLoginEmail: '', pendingLoginExpiresAt: '', passwordHash: '', inviteTokenHash: '', inviteTokenExpiresAt: '' },
        $inc: { sessionVersion: 1, identityRevision: 1 },
      }, { new: true, session }).select('+sessionVersion');
      if (!saved) return null;
      await audit.createLog({ actor: saved, targetId: saved._id, action: 'EMPLOYEE_UPDATED', metadata: { source: 'employee_identity', event: 'LOGIN_EMAIL_VERIFIED', fields: ['loginEmail'] }, session });
      return saved;
    });
    if (user) clearReadCaches();
    return user;
  } catch (error) { throw databaseError(error); }
}

module.exports = { getIdentity, getAttendanceAccess, updateIdentity, confirmGoogleReplacement, indexName };
