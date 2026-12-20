const axios = require('axios');
const { createHash } = require('node:crypto');
const ApiError = require('../../utils/ApiError');
const management = require('./attendance-management.client');
const legacy = require('./attendance.client');
const { ReadCache } = require('../../utils/readCache');
const cache = new ReadCache({ name: 'attendance.v2.records', maxEntries: 150, maxBytes: 8 * 1024 * 1024 });
const reports = new ReadCache({ name: 'attendance.v2.reports', maxEntries: 30, maxBytes: 16 * 1024 * 1024 });
const capabilityCache = new ReadCache({ name: 'attendance.v2.capabilities', maxEntries: 5 });
const readScope = () => {
  const { origin, key } = settings('read');
  return [origin, createHash('sha256').update(key).digest('hex')];
};
const enabled = () => process.env.EEP_ATTENDANCE_V2_ENABLED === 'true';
const id = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
let active = 0, windowStart = Date.now(), readCount = 0;
const waiting = [];
function canonical(input) {
  if (typeof input !== 'string' || input.length > 254 || !/^[a-z0-9._%+-]+@(9xero\.com|gmail\.com)$/i.test(input.trim())) throw new ApiError(400, 'Use a company email or personal Gmail');
  const [local, domain] = input.trim().toLowerCase().split('@');
  const name = domain === 'gmail.com' ? local.split('+')[0].replaceAll('.', '') : local;
  if (domain === 'gmail.com' && !/^[a-z0-9]+$/.test(name)) throw new ApiError(400, 'Unsupported Gmail address');
  return name + '@' + domain;
}
function settings(kind) {
  if (!enabled()) throw new ApiError(503, 'Attendance v2 is disabled in EEP');
  const config = management.config();
  const origin = new URL(config.url).origin;
  const key = kind === 'read' ? process.env.ATTENDANCE_API_KEY : config.key;
  if (!key || key === (kind === 'read' ? config.key : process.env.ATTENDANCE_API_KEY)) throw new ApiError(503, 'Configure separate Attendance read and management keys');
  return { origin, key, timeout: config.timeout };
}
async function request(kind, method, path, data, params) {
  const config = settings(kind);
  const headers = { [kind === 'read' ? 'x-api-key' : 'x-management-api-key']: config.key };
  if (active >= 2) {
    if (waiting.length >= 100) throw new ApiError(503, 'Attendance request queue is full');
    await new Promise(resolve => waiting.push(resolve));
  } else active++;
  try {
    if (kind === 'read') {
      if (Date.now() - windowStart >= 60000) { windowStart = Date.now(); readCount = 0; }
      if (++readCount > 110) throw new ApiError(429, 'Attendance read budget reached. Retry after one minute.');
    }
    const response = await axios({ method, url: config.origin + path, data, params, headers, timeout: config.timeout,
      maxRedirects: 0, maxContentLength: 2 * 1024 * 1024 });
    if (response.data?.success !== true) throw new ApiError(502, 'Invalid Attendance v2 response');
    return response.data;
  } catch (error) {
    if (error.isOperational) throw error;
    const status = error.response?.status;
    if (kind === 'proof' && status === 429) {
      const header = error.response.headers?.['retry-after'];
      const seconds = /^\d+$/.test(header || '') ? Number(header) : Math.ceil((Date.parse(header) - Date.now()) / 1000);
      const cooldown = error.response.data?.message === 'Wait before requesting another proof';
      const fallback = cooldown ? 60 : 900;
      const retry = new ApiError(429, cooldown ? 'Wait before requesting another code.' : 'Mailbox verification is temporarily rate limited.');
      retry.retryAfterSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 900) : fallback;
      retry.proofCooldown = cooldown;
      throw retry;
    }
    if (kind === 'proof' && status === 403) throw new ApiError(409, 'Mailbox verification is no longer available. Refresh the page or contact HR.');
    if (kind === 'proof' && status === 503) throw new ApiError(503, 'Mailbox verification is temporarily unavailable. Try again later.');
    if (status === 413 && path.includes('/reports/')) throw new ApiError(413, 'Attendance report page is too large');
    const message = { 400: 'Attendance rejected the request or mailbox proof', 401: 'Attendance integration credentials rejected', 404: 'Attendance identity or endpoint unavailable', 409: 'Attendance version, binding or proof changed. Refresh and review.', 429: 'Attendance rate limit reached. Wait before retrying.', 503: 'Attendance v2 capability is disabled or migration is incomplete' }[status];
    throw new ApiError([400,404,409,429,503].includes(status) ? status : 502, message || 'Attendance v2 is unavailable. Retry the persisted operation.');
  } finally { const next = waiting.shift(); if (next) next(); else active--; }
}
async function capabilities() {
  const result = await request('read', 'GET', '/api/v2/integration/attendance/capabilities');
  if (result.version !== 2 || typeof result.personalEmail !== 'boolean' || typeof result.emailReplacement !== 'boolean') throw new ApiError(502, 'Invalid Attendance capabilities');
  return result;
}
async function reportingAvailable() {
  const result = await capabilityCache.read(JSON.stringify(readScope()), capabilities, { ttlMs: 20000 });
  return result.value.bulkReporting === true;
}
function inconsistentReport() {
  const error = new ApiError(502, 'Attendance report pages changed or were incomplete. Retry the report.');
  error.inconsistentReport = true;
  return error;
}
async function reportPages(operation, scope, limit) {
  const rows = [], recordIds = new Set(), days = new Set();
  const from = scope.date || scope.from, to = scope.date || scope.to;
  const refs = scope.employeeRefs && new Set(scope.employeeRefs);
  let total;
  for (let page = 1; page <= 100; page++) {
    const input = { ...scope, page, limit };
    const post = operation === 'bulk';
    const result = await request('read', post ? 'POST' : 'GET', '/api/v2/integration/attendance/reports/' + operation, post ? input : undefined, post ? undefined : input);
    const p = result.pagination;
    if (result.version !== 2 || result.timezone !== 'Asia/Karachi' || result.pageComplete !== true ||
      result.scope?.from !== from || result.scope?.to !== to || !Number.isFinite(Date.parse(result.retrievedAt)) ||
      !Array.isArray(result.data) || !p || !Number.isSafeInteger(p.total) || p.total < 0 ||
      p.page !== page || p.limit !== limit || p.totalPages !== Math.ceil(p.total / limit) ||
      p.hasMore !== (page * limit < p.total) || (page > 1 && total !== p.total) ||
      result.data.length !== Math.max(0, Math.min(limit, p.total - (page - 1) * limit))) throw inconsistentReport();
    if (p.total > 50000) throw new ApiError(400, 'Attendance report is too large. Narrow the date range.');
    total = p.total;
    const parsed = legacy.records(result);
    for (const [index, raw] of result.data.entries()) {
      const row = parsed[index];
      const mapped = id(raw.employeeRef);
      if (!id(raw.attendanceIdentityId) || (mapped ? raw.mappingStatus !== 'mapped' : raw.employeeRef !== null || raw.mappingStatus !== 'unmapped') ||
        (refs && !refs.has(raw.employeeRef)) || row.date < from || row.date > to) {
        throw new ApiError(502, 'Attendance returned a record outside the requested scope or identity');
      }
      const day = raw.attendanceIdentityId + '/' + row.date;
      if (recordIds.has(row.recordId) || days.has(day)) throw inconsistentReport();
      recordIds.add(row.recordId);
      days.add(day);
      rows.push({ ...row, employeeRef: raw.employeeRef, attendanceIdentityId: raw.attendanceIdentityId });
    }
    if (!p.hasMore) {
      if (rows.length !== total) throw inconsistentReport();
      return rows;
    }
  }
  throw new ApiError(400, 'Attendance report spans too many pages. Narrow the date range.');
}
async function report(operation, scope) {
  return reports.read(JSON.stringify([...readScope(), operation, scope]), async () => {
    let limit = 500;
    let retried = false;
    for (;;) {
      try {
        return await reportPages(operation, scope, limit);
      } catch (error) {
        if (error.statusCode === 413 && limit > 125) { limit /= 2; continue; }
        if (error.inconsistentReport && !retried) { retried = true; continue; }
        throw error;
      }
    }
  }, { ttlMs: 20000 });
}
async function verification(user) {
  const ref = String(user._id);
  const result = await request('management', 'GET', '/api/v1/integration/employees/identity-v2/verification', undefined, { employeeRef: ref });
  const states = ['none','pending','verified','proof_expired','expired','cancelled','completed'];
  const timestamps = ['startedAt','pendingExpiresAt','proofSentAt','proofVerifiedAt','proofExpiresAt','completedAt'];
  if (result.employeeRef !== ref || !id(result.attendanceIdentityId) || result.attendanceIdentityId !== user.attendanceEmployeeId ||
    !states.includes(result.status) || typeof result.canConfirm !== 'boolean' || !Number.isSafeInteger(result.accessVersion) || result.accessVersion < 0 ||
    timestamps.some(key => result[key] != null && (typeof result[key] !== 'string' || !Number.isFinite(Date.parse(result[key])))) ||
    (result.reservedEmail != null && typeof result.reservedEmail !== 'string') || (result.canConfirm && (result.status !== 'verified' || !result.reservedEmail))) {
    throw new ApiError(502, 'Invalid mailbox verification status or permanent Attendance identity');
  }
  return { status: result.status, canConfirm: result.canConfirm, accessVersion: result.accessVersion, reservedEmail: result.reservedEmail ?? null,
    ...Object.fromEntries(timestamps.map(key => [key, result[key] ?? null])) };
}
function employee(value) {
  if (!value || !id(value.employeeId) || (value.employeeRef != null && !id(value.employeeRef)) || !management.validEmployee(value, value.email) || canonical(value.email) !== value.email) throw new ApiError(502, 'Invalid Attendance identity');
  for (const key of ['pendingEmail','pendingEmailExpiresAt']) if (value[key] != null && typeof value[key] !== 'string') throw new ApiError(502, 'Invalid replacement state');
  return { ...management.sanitizeEmployee(value), employeeRef: value.employeeRef || null, pendingEmail: value.pendingEmail || null, pendingEmailExpiresAt: value.pendingEmailExpiresAt || null };
}
async function directory() {
  const rows = [];
  for (let page = 1; page <= 100; page++) {
    const response = await request('management', 'GET', '/api/v1/integration/employees/', undefined, { page, limit: 100 });
    if (!Array.isArray(response.data) || !Number.isInteger(response.pagination?.totalPages) || response.pagination.totalPages > 100) throw new ApiError(502, 'Invalid Attendance directory pagination');
    rows.push(...response.data.map(employee));
    if (page >= response.pagination.totalPages) {
      if (new Set(rows.map(row => row.employeeId)).size !== rows.length || new Set(rows.filter(row => row.employeeRef).map(row => row.employeeRef)).size !== rows.filter(row => row.employeeRef).length) throw new ApiError(502, 'Conflicting Attendance identities');
      return rows;
    }
    if (!response.data.length) throw new ApiError(502, 'Incomplete Attendance directory');
  }
  throw new ApiError(502, 'Attendance directory exceeds supported size');
}
async function mutate(payload) {
  const response = await request('management', 'POST', '/api/v1/integration/employees/identity-v2', payload);
  const result = response.results?.[0];
  const remote = employee(result?.employee);
  if (response.results.length !== 1 || result.outcome !== 'applied' || remote.employeeRef !== payload.employeeRef || (payload.employeeId && remote.employeeId !== payload.employeeId) || remote.accessVersion !== payload.expectedVersion + 1) throw new ApiError(502, 'Unexpected Attendance mutation identity or version');
  return { outcome: 'applied', email: remote.email, employee: remote };
}
async function records(user, operation, params = {}) {
  const ref = String(user._id), attendanceId = user.attendanceEmployeeId;
  if (!id(ref) || !id(attendanceId)) throw new ApiError(409, 'Attendance identity requires reviewed reconciliation');
  if (!['today','daily','monthly','history','summary'].includes(operation)) throw new ApiError(400, 'Invalid attendance read');
  const config = settings('read');
  const key = JSON.stringify([config.origin, require('crypto').createHash('sha256').update(config.key).digest('hex'), ref, attendanceId, operation, params]);
  const result = await cache.read(key, async () => {
    const rows = [];
    for (let page = 1; page <= 50; page++) {
      const paging = ['summary','monthly'].includes(operation) ? {} : { page, limit: 100 };
      const response = await request('read', 'GET', '/api/v2/integration/attendance/' + operation, undefined, { ...params, employeeRef: ref, ...paging });
      if (response.employeeRef !== ref || response.attendanceIdentityId !== attendanceId) throw new ApiError(502, 'Attendance returned a different permanent identity');
      if (operation === 'summary') return legacy.summary(response);
      const batch = legacy.records(response);
      if (batch.some(row => params.date && row.date !== params.date || params.month && !row.date.startsWith(params.month + '-') || params.from && row.date < params.from || params.to && row.date > params.to)) throw new ApiError(502, 'Attendance returned records outside the requested range');
      rows.push(...batch);
      if (!response.pagination) {
        if (operation !== 'monthly') throw new ApiError(502, 'Missing Attendance pagination');
        if (new Set(rows.map(row=>row.recordId)).size !== rows.length || new Set(rows.map(row=>row.date)).size !== rows.length) throw new ApiError(502, 'Duplicate Attendance history');
        return rows;
      }
      if (!Number.isInteger(response.pagination.totalPages) || response.pagination.totalPages > 50) throw new ApiError(502, 'Invalid Attendance pagination');
      if (page >= response.pagination.totalPages) {
        if (new Set(rows.map(row => row.recordId)).size !== rows.length || new Set(rows.map(row => row.date)).size !== rows.length) throw new ApiError(502, 'Duplicate Attendance history');
        return rows;
      }
      if (!batch.length) throw new ApiError(502, 'Incomplete Attendance pagination');
    }
    throw new ApiError(502, 'Attendance pagination limit exceeded');
  }, { ttlMs: 20000 });
  return result;
}
async function proof(employeeId, otp) {
  const response = await request('proof', 'POST', '/api/auth/identity-proof/' + (otp ? 'verify-otp' : 'request-otp'), { employeeId, ...(otp ? { otp } : {}) });
  return { success: true, verified: Boolean(otp), message: otp ? 'Mailbox verified. Ask HR to confirm the replacement.' : 'Code sent to the reserved mailbox.',
    ...(!otp && { retryAfterSeconds: 60 }) };
}
module.exports = { enabled, canonical, id, capabilities, reportingAvailable, report, verification, directory, mutate, records, proof };
