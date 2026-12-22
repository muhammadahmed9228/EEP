const axios = require('axios');
const ApiError = require('../../utils/ApiError');
const { createHash } = require('node:crypto');
const { ReadCache } = require('../../utils/readCache');
const { timed } = require('../../utils/performance');
const pageCache = new ReadCache({ name: 'attendance.records', maxEntries: 100, maxBytes: 8 * 1024 * 1024 });
const BASE = 'https://ninexero-attendence.onrender.com/api/v1/integration/attendance';
const MAX_PAGES = 50;
const PAGE_SIZE = 100;
let inFlight = 0;
const MAX_IN_FLIGHT = 6;
const deadline = () => Date.now() + 120000;

function config() {
  const url = (process.env.ATTENDANCE_API_BASE_URL || BASE).replace(/\/$/, '');
  if (url !== BASE) throw new ApiError(503, 'Attendance service configuration is invalid');
  const key = process.env.ATTENDANCE_API_KEY;
  if (!key) throw new ApiError(503, 'Attendance service is not configured');
  const value = Number(process.env.ATTENDANCE_API_TIMEOUT_MS || 90000);
  if (!Number.isInteger(value) || value < 1000 || value > 120000) throw new ApiError(503, 'Attendance service timeout configuration is invalid');
  return { url, key, timeout: value };
}
function body(payload) {
  if (!payload || typeof payload !== 'object' || payload.success === false) throw new ApiError(502, 'Attendance service returned an invalid response');
  return payload.data ?? payload;
}
function records(payload) {
  const value = body(payload);
  const rows = Array.isArray(value) ? value : value?.records ?? value?.attendance ?? value?.items;
  if (!Array.isArray(rows)) throw new ApiError(502, 'Attendance service returned an invalid record list');
  return rows.map(record => {
    if (!record || typeof record !== 'object' || typeof record.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email.trim()) || typeof record.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(record.date) || !record.recordId) throw new ApiError(502, 'Attendance service returned an invalid record');
    const fields = ['checkInTime','checkOutTime','attendanceStatus','workStatus','wifi','isLate','offTime','totalWorkingMinutes','updatedAt','location','checkOutLocation','locationAccuracyMeters','checkOutAccuracyMeters','checkInAt','checkOutAt'];
    const result = { recordId: String(record.recordId), email: record.email.trim().toLowerCase(), date: record.date };
    for (const field of fields) {
      const value = record[field];
      if (value != null && !['string','number','boolean'].includes(typeof value)) throw new ApiError(502, 'Attendance service returned an invalid record field');
      result[field] = value ?? null;
    }
    if (result.totalWorkingMinutes != null && (typeof result.totalWorkingMinutes !== 'number' || !Number.isFinite(result.totalWorkingMinutes) || result.totalWorkingMinutes < 0)) throw new ApiError(502, 'Attendance service returned an invalid duration');
    return result;
  });
}
function summary(payload) {
  const value = body(payload); const s = value?.summary ?? value;
  const fields = ['presentDays','completedDays','incompleteDays','onSiteDays','workFromHomeDays','lateDays','earlyCheckoutDays','totalWorkingMinutes','totalWorkingHours'];
  if (!s || typeof s !== 'object' || fields.some(k => typeof s[k] !== 'number' || !Number.isFinite(s[k]) || s[k] < 0)) throw new ApiError(502, 'Attendance service returned an invalid summary');
  return Object.fromEntries(fields.map(k => [k, s[k]]));
}
async function request(path, params, until = deadline()) {
  if (!['/today','/daily','/history','/monthly','/summary'].includes(path)) throw new ApiError(500, 'Invalid attendance operation');
  const { url, key, timeout } = config();
  const remaining = until - Date.now();
  if (remaining <= 0) throw new ApiError(504, 'Attendance service timed out; please retry');
  if (inFlight >= MAX_IN_FLIGHT) throw new ApiError(503, 'Attendance service is busy; please retry later');
  inFlight++;
  try {
    const response = await timed('upstream', 'attendance.read', () => axios.get(url + path, { params, headers: { 'x-api-key': key }, timeout: Math.min(timeout, remaining), maxRedirects: 0, maxContentLength: 2 * 1024 * 1024 }));
    return response.data;
  } catch (error) {
    if (error.isOperational) throw error;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') throw new ApiError(504, 'Attendance service timed out; please retry');
    if (error.response?.status === 429) throw new ApiError(503, 'Attendance service is busy; please retry later');
    throw new ApiError(502, 'Attendance service is unavailable; please retry');
  } finally {
    inFlight--;
  }
}
async function loadPages(path, params, until = deadline()) {
  const result = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const payload = await request(path, { ...params, page, limit: PAGE_SIZE }, until);
    const rows = records(payload); result.push(...rows);
    const value = body(payload);
    const pagination = value?.pagination ?? payload.pagination;
    if (pagination) {
      const totalPages = Number(pagination.totalPages);
      if (!Number.isInteger(totalPages) || totalPages < 0 || totalPages > MAX_PAGES || (totalPages > 0 && page > totalPages)) throw new ApiError(502, 'Attendance service returned invalid pagination');
      if (page >= totalPages) return result;
      if (!rows.length) throw new ApiError(502, 'Attendance service returned incomplete pagination');
    } else if (rows.length < PAGE_SIZE) return result;
  }
  throw new ApiError(502, 'Attendance report exceeds the supported pagination limit');
}
async function allPages(path, params, until = deadline()) {
  const settings = config();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const current = path === '/today' || params.date === today || params.month === today.slice(0, 7);
  const key = createHash('sha256').update(JSON.stringify([settings.url, settings.key, path, Object.entries(params).sort(), path === '/today' ? today : null])).digest('hex');
  const result = await pageCache.read(key, async () => {
    const rows = await loadPages(path, params, until);
    if (rows.some(row => (params.email && row.email !== params.email.trim().toLowerCase()) || (params.date && row.date !== params.date) || (path === '/today' && row.date !== today))) throw new ApiError(502, 'Attendance service returned records outside the requested identity or date');
    return rows;
  }, { ttlMs: current ? 20000 : 300000 });
  return Object.defineProperty([...result.value], 'cache', { value: result.cache });
}
module.exports = { request, allPages, records, summary, deadline, MAX_PAGES, PAGE_SIZE };
