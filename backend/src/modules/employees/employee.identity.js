const ApiError = require('../../utils/ApiError');

const enabled = () => process.env.EMPLOYEE_IDENTITY_ENABLED === 'true';
const normalize = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const valid = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const company = value => valid(value) && value.endsWith('@9xero.com');
const approved = user => user?.status === 'active' && user.eepAccessApproved !== false;

function requireEnabled() {
  if (!enabled()) throw new ApiError(503, 'Employee identity management is disabled');
}

function assertManager(actor, target) {
  if (actor?.role === 'superadmin') return;
  if (actor?.role === 'admin' && target?.role === 'employee') return;
  throw new ApiError(403, 'You cannot manage this employee identity');
}

function attendanceIdentity(user) {
  const login = normalize(user?.email);
  const stored = normalize(user?.attendanceIdentityEmail);
  const reviewed = Boolean(user?.attendanceIdentityReviewedAt);
  const email = stored || (!user?.identityManaged && company(login) ? login : '');
  if (process.env.EEP_ATTENDANCE_V2_ENABLED === 'true' && user?.attendanceEmployeeId && valid(email)) return { email, status: 'linked' };
  if (user?.attendanceIdentityReviewRequired || (stored && stored !== login && !reviewed)) return { email, status: 'identity_review' };
  if (!valid(email)) return { email: '', status: 'unlinked' };
  if (!company(email)) return { email, status: 'pending_integration' };
  return { email, status: 'linked' };
}

function authoritativeGoogle(payload, email) {
  return payload?.email_verified === true && Boolean(payload.sub) && normalize(payload.email) === email &&
    (email.endsWith('@gmail.com') || (normalize(payload.hd) !== '' && email.endsWith('@' + normalize(payload.hd))));
}

function attendanceOwners(email) {
  return { $or: [
    { attendanceIdentityEmail: email },
    { email, attendanceIdentityEmail: null, identityManaged: { $ne: true } },
  ] };
}

module.exports = { enabled, requireEnabled, normalize, valid, company, approved, assertManager, attendanceIdentity, attendanceOwners, authoritativeGoogle };
