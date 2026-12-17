const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ApiError(400, 'Use a valid YYYY-MM-DD date');
  const d = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== value || d.getUTCFullYear() < 2000 || d.getUTCFullYear() > 2100) throw new ApiError(400, 'Use a valid YYYY-MM-DD date');
  return value;
}
function month(value) {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value) || +value.slice(0,4) < 2000 || +value.slice(0,4) > 2100) throw new ApiError(400, 'Use a valid YYYY-MM month');
  return value;
}
function id(value) { if (!mongoose.isValidObjectId(value)) throw new ApiError(400, 'Invalid employee ID'); return value; }
function page(query) {
  const page = Number(query.page ?? 1), limit = Number(query.limit ?? 25);
  if (!Number.isInteger(page) || page < 1 || page > 10000 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new ApiError(400, 'Invalid pagination');
  return {page, limit};
}
function filters(query) {
  for (const [key,value] of Object.entries(query)) {
    if (!['date','from','to','employeeId','page','limit','search','department','status','attendanceStatus','workStatus','sort','order','recordsFirst'].includes(key) || typeof value !== 'string') throw new ApiError(400, 'Invalid attendance query');
  }
  const search = String(query.search || '').trim(), department = String(query.department || '').trim();
  if (search.length > 100 || department.length > 150) throw new ApiError(400, 'Invalid filter');
  const status = query.status || 'active', attendanceStatus = query.attendanceStatus || '', workStatus = query.workStatus || '';
  if (!['active','inactive','all'].includes(status) || !['','Checked In','Checked Out','No Record'].includes(attendanceStatus) || !['','On-site','Work-from-home'].includes(workStatus)) throw new ApiError(400, 'Invalid attendance filter');
  const sort = query.sort || 'name', order = query.order || 'asc', recordsFirst = query.recordsFirst || 'true';
  if (!['name','checkIn','checkOut','duration','attendanceStatus'].includes(sort) || !['asc','desc'].includes(order) || !['true','false'].includes(recordsFirst)) throw new ApiError(400, 'Invalid attendance sort');
  return {search, department, status, attendanceStatus, workStatus, sort, order, recordsFirst: recordsFirst === 'true', ...page(query)};
}
function range(from, to) { date(from); date(to); const days = (Date.parse(to) - Date.parse(from)) / 86400000; if (days < 0 || days > 30) throw new ApiError(400, 'Date range must be at most 31 days'); return days + 1; }
module.exports = { date, month, id, page, filters, range };
