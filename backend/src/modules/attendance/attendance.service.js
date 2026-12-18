const User = require('../users/user.model');
const ApiError = require('../../utils/ApiError');
const upstream = require('../../integrations/attendance/attendance.client');
const v = require('./attendance.validation');
const { ReadCache } = require('../../utils/readCache');
const individualCache = new ReadCache({ name: 'attendance.individual', maxEntries: 100, maxBytes: 8 * 1024 * 1024 });
const companyEmail = email => typeof email === 'string' && /^[^\s@]+@9xero\.com$/.test(email.trim().toLowerCase());
const norm = email => String(email || '').trim().toLowerCase();
const localDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
const employeeDTO = u => ({ id: String(u._id), name:u.name, email:u.email, employeeId:u.employeeId || null, department:u.department || null, designation:u.designation || null, picture:u.picture || null, status:u.status });
function linkedIdentity(user) { return companyEmail(user?.email) && !user.attendanceIdentityReviewRequired && (!user.attendanceIdentityEmail || norm(user.attendanceIdentityEmail) === norm(user.email)); }
function assertIdentity(user) { if (!linkedIdentity(user)) throw new ApiError(422, 'Attendance identity is not linked to a valid @9xero.com account or requires HR review; contact HR'); return norm(user.email); }
async function target(id) { v.id(id); const user = await User.findById(id).select('name email employeeId department designation picture status attendanceIdentityEmail attendanceIdentityReviewRequired').lean(); if (!user) throw new ApiError(404, 'Employee not found'); return user; }
function ensureOwned(rows, email) { if (rows.some(r => r.email !== email)) throw new ApiError(502, 'Attendance service returned records for an unexpected identity'); return rows; }
async function individual(user, month) {
  v.month(month); const email = assertIdentity(user); const until = upstream.deadline();
  const result = await individualCache.read(JSON.stringify([String(user._id), email, month, localDate()]), async () => {
  const [monthly, summaryResult, todayRows] = await Promise.all([
    upstream.request('/monthly', { email, month }, until),
    upstream.request('/summary', { email, month }, until),
    upstream.allPages('/today', { email }, until),
  ]);
  const records = ensureOwned(upstream.records(monthly), email);
  if (records.some(r => !r.date.startsWith(month + '-'))) throw new ApiError(502, 'Attendance service returned records outside the requested month');
  const today = ensureOwned(todayRows, email);
  if (today.length > 1 || today.some(r => r.date !== localDate())) throw new ApiError(502, 'Attendance service returned invalid today records');
  return { records, summary: upstream.summary(summaryResult), today: today[0] || null };
  }, { ttlMs: 20000 });
  return { employee: employeeDTO(user), month, ...result.value, retrievedAt: result.cache.retrievedAt, cache: result.cache };
}
async function getMine(actor, month) { return individual(actor, month); }
async function getEmployee(id, month) { return individual(await target(id), month); }
const isYes = value => value === true || String(value).trim().toLowerCase() === 'yes';
const equal = (a,b) => String(a || '').toLowerCase() === b.toLowerCase();
function overview(rows) {
  const withRecord = rows.filter(r => r.record);
  return { totalEmployees:rows.length, recorded:withRecord.length, checkedIn:withRecord.filter(r=>equal(r.record.attendanceStatus,'Checked In')).length, checkedOut:withRecord.filter(r=>equal(r.record.attendanceStatus,'Checked Out')).length, noRecord:rows.filter(r=>r.identityStatus === 'no_record').length, invalidIdentity:rows.filter(r=>r.identityStatus === 'invalid_email').length, late:withRecord.filter(r=>isYes(r.record.isLate)).length, earlyCheckout:withRecord.filter(r=>isYes(r.record.offTime)).length, onSite:withRecord.filter(r=>equal(r.record.workStatus,'On-site')).length, workFromHome:withRecord.filter(r=>equal(r.record.workStatus,'Work-from-home')).length };
}
function sortRows(rows, filters) {
  const field = {name: row => row.employee.name, checkIn: row => row.record?.checkInTime, checkOut: row => row.record?.checkOutTime, duration: row => row.record?.totalWorkingMinutes, attendanceStatus: row => row.record?.attendanceStatus}[filters.sort || 'name'];
  const compare = (a,b) => {
    if (filters.recordsFirst !== false && Boolean(a.record) !== Boolean(b.record)) return a.record ? -1 : 1;
    const x=field(a), y=field(b);
    if (x == null || x === '') return y == null || y === '' ? String(a.employee.name).localeCompare(String(b.employee.name)) : 1;
    if (y == null || y === '') return -1;
    const n = typeof x === 'number' && typeof y === 'number' ? x-y : String(x).localeCompare(String(y), undefined, {numeric:true, sensitivity:'base'});
    return n ? n * (filters.order === 'desc' ? -1 : 1) : String(a.employee.name).localeCompare(String(b.employee.name));
  };
  return rows.sort(compare);
}
function merge(directory, records, date, filters) {
  const byEmail = new Map(); const counts = new Map(); for(const u of directory){const email=norm(u.email);counts.set(email,(counts.get(email)||0)+1);} const allEmails = new Set(directory.filter(u=>linkedIdentity(u)&&counts.get(norm(u.email))===1).map(u=>norm(u.email)));
  for (const r of records) {
    if (r.date !== date || byEmail.has(r.email)) throw new ApiError(502, 'Attendance service returned inconsistent daily records');
    byEmail.set(r.email,r);
  }
  const unknownExternalRecords = records.filter(r=>!allEmails.has(r.email)).length;
  let rows = directory.filter(u => (filters.status === 'all' || u.status === filters.status) && (!filters.department || (u.department || '') === filters.department) && (!filters.search || `${u.name} ${u.email}`.toLowerCase().includes(filters.search.toLowerCase())))
    .map(u => { const valid = linkedIdentity(u) && counts.get(norm(u.email))===1; const record = valid ? byEmail.get(norm(u.email)) || null : null; return {employee:employeeDTO(u), date, record, identityStatus: !valid ? 'invalid_email' : record ? 'matched' : 'no_record'}; });
  rows = rows.filter(row => (!filters.attendanceStatus || (filters.attendanceStatus === 'No Record' ? row.identityStatus === 'no_record' : equal(row.record?.attendanceStatus, filters.attendanceStatus))) && (!filters.workStatus || equal(row.record?.workStatus, filters.workStatus)));
  return {rows:sortRows(rows, filters), summary:overview(rows), unknownExternalRecords};
}
async function directory() { return User.find({}).select('name email employeeId department designation picture status attendanceIdentityEmail attendanceIdentityReviewRequired').sort({name:1,_id:1}).lean(); }
async function daily(query) {
  const date = v.date(query.date || localDate()), filters = v.filters(query), until = upstream.deadline();
  const [users, records] = await Promise.all([directory(), upstream.allPages('/daily',{date},until)]);
  const merged = merge(users,records,date,filters), total=merged.rows.length, start=(filters.page-1)*filters.limit;
  return {date, records:merged.rows.slice(start,start+filters.limit), summary:merged.summary, unknownExternalRecords:merged.unknownExternalRecords, pagination:{page:filters.page,limit:filters.limit,total,totalPages:Math.ceil(total/filters.limit)}, retrievedAt:records.cache?.retrievedAt || new Date().toISOString(), cache:records.cache || null};
}
async function report(query, forExport = false) {
  const from = v.date(query.from), to = v.date(query.to), count = v.range(from,to), filters = v.filters(query), users = await directory(), until = upstream.deadline();
  if (query.employeeId) { v.id(query.employeeId); if (!users.some(u=>String(u._id)===query.employeeId)) throw new ApiError(404,'Employee not found'); }
  const dates = Array.from({length:count},(_,i)=>new Date(Date.parse(from)+i*86400000).toISOString().slice(0,10));
  const results = new Array(dates.length); let next=0;
  async function worker() { while (next < dates.length) { const i=next++; results[i]=await upstream.allPages('/daily',{date:dates[i]},until); } }
  await Promise.all(Array.from({length:Math.min(3,count)},()=>worker()));
  let rows = dates.flatMap((d,i)=>merge(users,results[i],d,filters).rows);
  if (query.employeeId) rows=rows.filter(r=>r.employee.id===query.employeeId);
  if (rows.length > 50000) throw new ApiError(400,'Report is too large; narrow the date range or filters');
  const total=rows.length, start=(filters.page-1)*filters.limit;
  const snapshots = results.map(result => result.cache).filter(Boolean);
  const cache = snapshots.length ? {status:snapshots.some(snapshot=>snapshot.status==='hit')?'hit':'miss',retrievedAt:new Date(Math.min(...snapshots.map(snapshot=>Date.parse(snapshot.retrievedAt)))).toISOString(),staleUntil:new Date(Math.min(...snapshots.map(snapshot=>Date.parse(snapshot.staleUntil)))).toISOString()} : null;
  return {from,to,records:forExport?rows:rows.slice(start,start+filters.limit),pagination:{page:filters.page,limit:filters.limit,total,totalPages:Math.ceil(total/filters.limit)},retrievedAt:cache?.retrievedAt || new Date().toISOString(),cache};
}
function csv(rows) {
  const columns = [['Name',r=>r.employee.name],['Email',r=>r.employee.email],['Department',r=>r.employee.department],['Designation',r=>r.employee.designation],['Account status',r=>r.employee.status],['Date',r=>r.date],['Check in',r=>r.record?.checkInTime],['Check out',r=>r.record?.checkOutTime],['Attendance status',r=>r.record?.attendanceStatus || (r.identityStatus === 'invalid_email' ? 'Attendance Not Linked' : 'No Record')],['Work status',r=>r.record?.workStatus],['Late',r=>r.record?.isLate],['Early checkout',r=>r.record?.offTime],['Working minutes',r=>r.record?.totalWorkingMinutes]];
  const safe = value => { let s = String(value ?? ''); if (/^[\s\u0000-\u001f]*[=+@\-\t\r]/.test(s)) s="'"+s; return '"'+s.replace(/"/g,'""')+'"'; };
  return '\ufeff'+[columns.map(c=>safe(c[0])).join(','),...rows.map(r=>columns.map(c=>safe(c[1](r))).join(','))].join('\r\n');
}
module.exports={getMine,getEmployee,daily,report,csv,merge,overview,companyEmail,localDate,individual,sortRows,linkedIdentity};
