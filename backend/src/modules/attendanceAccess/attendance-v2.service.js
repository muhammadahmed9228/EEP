const mongoose = require('mongoose');
const { randomUUID } = require('crypto');
const User = require('../users/user.model');
const Operation = require('./attendanceAccess.model');
const client = require('../../integrations/attendance/attendance-v2.client');
const ApiError = require('../../utils/ApiError');
const { clearReadCaches } = require('../../utils/readCache');
const validation = require('./attendanceAccess.validation');

const open = ['pending','uncertain'];
const actorDTO = actor => ({ userId: actor._id, name: actor.name, email: actor.email, role: actor.role });
const actorId = actor => String(actor._id);
async function target(id, actor, session) {
  if (!['admin','superadmin'].includes(actor?.role)) throw new ApiError(403, 'HR or CEO access required');
  validation.id(id);
  const user = await User.findById(id).session(session || null);
  if (!user) throw new ApiError(404, 'Employee not found');
  return user;
}
async function verification(id, actor) {
  const user = await target(id, actor);
  if (!user.attendanceEmployeeId) throw new ApiError(409, 'Attendance association requires HR review');
  const status = await client.verification(user);
  return { ...status, canConfirm: status.canConfirm && user.status === 'active' };
}
function allowed(user, remote, action) {
  if (['deactivate','revoke'].includes(action)) return Boolean(remote && user.attendanceEmployeeId === remote.employeeId);
  if (user.status !== 'active') return false;
  if (action === 'map') return Boolean(remote && (!remote.employeeRef || remote.employeeRef === String(user._id)) && (!user.attendanceEmployeeId || user.attendanceEmployeeId === remote.employeeId));
  if (action === 'authorize') return !remote ? !user.attendanceEmployeeId : remote.employeeRef === String(user._id) && !remote.approved && remote.active && remote.status !== 'revoked';
  if (!remote || remote.employeeRef !== String(user._id) || user.attendanceEmployeeId !== remote.employeeId) return false;
  if (action === 'renew') return !remote.approved;
  if (action === 'activate') return remote.approved && !remote.active;
  if (action === 'replace-start') return remote.active && remote.approved && (!remote.pendingEmail || Date.parse(remote.pendingEmailExpiresAt) <= Date.now());
  if (action === 'replace-confirm') return remote.active && remote.approved && Boolean(remote.pendingEmail) && Date.parse(remote.pendingEmailExpiresAt) > Date.now();
  return false;
}
async function roster() {
  const capabilities = await client.capabilities();
  const [users, remote, operations] = await Promise.all([User.find({}).sort({ name: 1, _id: 1 }).limit(501).lean(), client.directory(), Operation.find({ state: { $in: open } }).lean()]);
  if (users.length > 500) throw new ApiError(503, 'Narrow the employee roster before reconciliation');
  const rows = users.map(user => {
    const mapped = remote.find(row => row.employeeRef === String(user._id));
    const conflict = Boolean(user.attendanceEmployeeId && (!mapped || mapped.employeeId !== user.attendanceEmployeeId));
    const pending = operations.filter(operation => String(operation.employee) === String(user._id)).map(operation => ({ id: operation._id, state: operation.state, action: operation.action }));
    const reconciled = mapped && user.attendanceEmployeeId === mapped.employeeId;
    const status = conflict ? 'identity_review' : mapped && !reconciled ? 'identity_review' : mapped?.pendingEmail ? 'replacement_pending' : mapped?.status || 'not_registered';
    return { employee: { id: String(user._id), name: user.name, email: user.email, department: user.department, status: user.status, picture: user.picture },
      attendance: mapped || null, status, pending, reconciled: Boolean(reconciled), eligible: !pending.length && !conflict && user.status === 'active' && (!mapped || allowed(user, mapped, 'authorize')),
      exclusionReason: conflict ? 'Permanent mapping conflict' : pending.length ? 'Resolve the persisted operation' : user.status !== 'active' ? 'Inactive EEP account' : mapped?.status === 'revoked' ? 'Explicit renewal required' : null };
  });
  return { capabilities, rows, identities: remote, retrievedAt: new Date().toISOString() };
}
async function create(input, actor) {
  if (!['admin','superadmin'].includes(actor?.role)) throw new ApiError(403, 'HR or CEO access required');
  if (!client.enabled()) throw new ApiError(503, 'Attendance v2 disabled');
  const fields = ['employeeId','action','expectedVersion','reason','requestId','attendanceEmployeeId','email'];
  validation.fields(input, fields);
  validation.id(input.employeeId); validation.version(input.expectedVersion); validation.reason(input.reason); validation.operationId(input.requestId);
  if (!['map','authorize','renew','activate','deactivate','revoke','replace-start','replace-confirm'].includes(input.action)) throw new ApiError(400, 'Invalid Attendance identity action');
  const previous = await Operation.findById(input.requestId);
  if (previous) {
    if (previous.contract !== 2 || previous.intent !== JSON.stringify(input) || String(previous.actor.userId) !== actorId(actor)) throw new ApiError(409, 'Request ID belongs to another reviewed decision');
    return execute(previous._id, actor);
  }
  const caps = await client.capabilities();
  if (!(await User.collection.indexes()).some(index=>index.name==='unique_attendance_employee_id'&&index.unique)) throw new ApiError(503,'Apply the reviewed Attendance mapping index first');
  if (input.action.startsWith('replace-') && !caps.emailReplacement) throw new ApiError(503, 'Attendance replacement is disabled');
  const user = await target(input.employeeId, actor);
  const identities = await client.directory();
  const remote = input.action === 'map' ? identities.find(row => row.employeeId === input.attendanceEmployeeId) : identities.find(row => row.employeeRef === String(user._id));
  if (!allowed(user, remote, input.action)) throw new ApiError(409, 'Review the current employee and permanent Attendance association');
  if ((remote?.accessVersion ?? 0) !== input.expectedVersion) throw new ApiError(409, 'Attendance version changed. Refresh and review.');
  if (input.action === 'replace-confirm') {
    if (caps.verificationStatus !== true) throw new ApiError(503, 'Mailbox verification status is unavailable');
    const proof = await client.verification(user);
    if (!proof.canConfirm || proof.accessVersion !== input.expectedVersion || proof.reservedEmail !== remote.pendingEmail) {
      throw new ApiError(409, 'Mailbox proof or version changed. Refresh verification before confirming.');
    }
  }
  const email = ['authorize','replace-start'].includes(input.action) ? client.canonical(input.email || remote?.email) : remote?.email;
  if (email?.endsWith('@gmail.com') && !caps.personalEmail) throw new ApiError(503, 'Personal Gmail is disabled in Attendance');
  const payload = { employeeRef: String(user._id), action: input.action, expectedVersion: input.expectedVersion, requestId: input.requestId, reason: input.reason.trim(), actor: String(actor.email || actor._id),
    ...(input.action === 'map' ? { employeeId: remote.employeeId } : {}), ...(['authorize','replace-start'].includes(input.action) ? { email } : {}) };
  await mongoose.connection.transaction(async session => {
    const current = await target(input.employeeId, actor, session);
    if (!allowed(current, remote, input.action)) throw new ApiError(409, 'Employee changed during review');
    if (await Operation.exists({ employee: current._id, state: { $in: open } }).session(session)) throw new ApiError(409, 'Resolve the earlier Attendance operation first');
    current.attendanceAccessRevision = (current.attendanceAccessRevision || 0) + 1;
    await current.save({ session });
    await Operation.create([{ _id: input.requestId, employee: current._id, email, actor: actorDTO(actor), action: input.action, expectedVersion: input.expectedVersion,
      source: 'manual', contract: 2, intent: JSON.stringify(input), reason: payload.reason, before: remote || null, payload, state: 'pending' }], { session });
  });
  return execute(input.requestId, actor);
}
async function execute(id, actor) {
  if (!['admin','superadmin'].includes(actor?.role)) throw new ApiError(403, 'HR or CEO access required');
  const op = await Operation.findById(id);
  if (!op || op.contract !== 2) throw new ApiError(404, 'Attendance v2 operation not found');
  if (!open.includes(op.state)) return require('./attendanceAccess.service').safeOperation(op);
  if (!client.enabled()) throw new ApiError(503, 'Attendance v2 disabled. The durable task is retained.');
  if (op.source === 'lifecycle' && await Operation.exists({ employee: op.employee, source: 'manual', state: { $in: open } })) return require('./attendanceAccess.service').safeOperation(op);
  try {
    if (!op.payload) {
      const user = await User.findById(op.employee);
      const remote = (await client.directory()).find(row => row.employeeRef === String(op.employee));
      if (!remote || remote.employeeId !== user?.attendanceEmployeeId) throw new ApiError(409, 'Review the permanent binding before lifecycle recovery');
      if (!remote.active) { op.state = 'completed'; op.result = { outcome: 'already_inactive', employee: remote }; await op.save(); return require('./attendanceAccess.service').safeOperation(op); }
      const payload = { employeeRef: String(op.employee), action: 'deactivate', expectedVersion: remote.accessVersion, requestId: op._id, reason: op.reason, actor: String(op.actor.email || op.actor.userId) };
      await Operation.updateOne({ _id: op._id, payload: null }, { $set: { payload } });
      op.payload = (await Operation.findById(op._id)).payload;
    }
    const result = await client.mutate(op.payload);
    await mongoose.connection.transaction(async session => {
      const currentOperation = await Operation.findById(op._id).session(session);
      if (!open.includes(currentOperation.state)) return;
      const user = await User.findById(op.employee).session(session);
      if (!user || user.attendanceEmployeeId && user.attendanceEmployeeId !== result.employee.employeeId) throw new ApiError(409, 'Permanent mapping conflict');
      user.attendanceEmployeeId = result.employee.employeeId;
      user.attendanceIdentityEmail = result.employee.email;
      user.attendanceIdentityReviewedAt = new Date();
      user.attendanceIdentityReviewRequired = false;
      user.identityRevision = (user.identityRevision || 0) + 1;
      await user.save({ session });
      await Operation.updateOne({ _id: op._id, state: { $in: open } }, { $set: { state: 'completed', result, message: null }, $inc: { attempts: 1 } }, { session });
    });
    clearReadCaches();
    // A local departure can race a completed upstream action. Retain and execute its durable deactivation.
    if (op.source === 'manual') {
      const departures = await Operation.find({ employee: op.employee, source: 'lifecycle', contract: 2, state: { $in: open } });
      for (const departure of departures) await execute(departure._id, actor);
    }
  } catch (error) {
    await Operation.updateOne({ _id: op._id, state: { $in: open } }, { $set: { state: error.statusCode === 409 ? 'conflict' : [400,404].includes(error.statusCode) ? 'failed' : 'uncertain', message: error.isOperational ? error.message : 'Outcome uncertain. Retry the same persisted request.' }, $inc: { attempts: 1 } });
  }
  return require('./attendanceAccess.service').safeOperation(await Operation.findById(id));
}
async function lifecycle(user, actor, session) {
  if (!user.attendanceEmployeeId && !await Operation.exists({ employee: user._id, contract: 2, state: { $in: open } }).session(session)) return null;
  const [op] = await Operation.create([{ _id: 'eep-v2-deactivate-' + randomUUID(), employee: user._id, email: user.attendanceIdentityEmail || user.email,
    contract: 2, actor: actorDTO(actor), source: 'lifecycle', action: 'deactivate', reason: 'EEP employee account deactivated', state: 'pending' }], { session });
  return op._id;
}
async function own(user, input) {
  if (!user.attendanceEmployeeId) throw new ApiError(409, 'Attendance association requires HR review');
  const remote = (await client.directory()).find(row => row.employeeRef === String(user._id));
  if (!remote || remote.employeeId !== user.attendanceEmployeeId) throw new ApiError(409, 'Attendance association changed');
  if (input) {
    validation.fields(input, ['otp','requestCode']);
    if (!remote.pendingEmail || !remote.active || !remote.approved || Date.parse(remote.pendingEmailExpiresAt) <= Date.now()) throw new ApiError(409, 'Replacement verification unavailable');
    if (input.requestCode === true && !input.otp) return client.proof(remote.employeeId);
    if (typeof input.otp !== 'string' || !/^\d{6}$/.test(input.otp)) throw new ApiError(400, 'Enter the six-digit code');
    return client.proof(remote.employeeId, input.otp);
  }
  return { email: remote.email, pendingEmail: remote.pendingEmail, pendingEmailExpiresAt: remote.pendingEmailExpiresAt, status: remote.status };
}
module.exports = { roster, create, execute, lifecycle, own, allowed, verification };
