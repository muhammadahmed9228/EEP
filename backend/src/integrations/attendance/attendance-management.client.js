const axios = require('axios');
const ApiError = require('../../utils/ApiError');
const BASE = 'https://ninexero-attendence.onrender.com/api/v1/integration/employees';
const DEVELOPMENT_BASE = 'http://localhost:5001/api/v1/integration/employees';
function config() {
  if (process.env.ATTENDANCE_MANAGEMENT_ENABLED !== 'true') throw new ApiError(503, 'Attendance access management is disabled in EEP');
  const url=(process.env.ATTENDANCE_MANAGEMENT_API_BASE_URL||BASE).replace(/\/$/,'');
  const key=process.env.ATTENDANCE_MANAGEMENT_API_KEY;
  const timeout=Number(process.env.ATTENDANCE_MANAGEMENT_TIMEOUT_MS||90000);
  const allowedUrl = url === BASE || (process.env.NODE_ENV === 'development' && url === DEVELOPMENT_BASE);
  if (!allowedUrl) throw new ApiError(503, 'Attendance access management configuration error: invalid ATTENDANCE_MANAGEMENT_API_BASE_URL. Only the production HTTPS endpoint is allowed, or the exact localhost:5001 endpoint with NODE_ENV=development');
  if (!key) throw new ApiError(503, 'Attendance access management configuration error: ATTENDANCE_MANAGEMENT_API_KEY is missing');
  if (key === process.env.ATTENDANCE_API_KEY) throw new ApiError(503, 'Attendance access management is not configured: the management key must differ from the attendance read-only key');
  if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 120000) throw new ApiError(503, 'Attendance access management configuration error: ATTENDANCE_MANAGEMENT_TIMEOUT_MS must be an integer between 1000 and 120000');
  return {url,key,timeout};
}
async function request(method,path,data,params,deadline) {
  if(!['GET /status','GET /audit','POST /status/bulk','POST /approve','POST /bulk-approve','PATCH /status'].includes(`${method} ${path}`)) throw new ApiError(500,'Invalid management operation');
  const {url,key,timeout}=config();
  const remaining=deadline?deadline-Date.now():timeout;
  if(remaining<=0)throw new ApiError(504,'Attendance management timed out');
  try {
    const response=await axios({method,url:url+path,headers:{'x-management-api-key':key},data,params,timeout:Math.min(timeout,remaining),maxRedirects:0,maxContentLength:2*1024*1024,validateStatus:s=>(s>=200&&s<300)||s===409});
    if(!response.data || typeof response.data!=='object') throw new ApiError(502,'Invalid attendance management response');
    if(response.status===409 && !Array.isArray(response.data.results)) throw new ApiError(409,'Attendance access changed or request conflict; review before retrying');
    return response.data;
  } catch(e) {
    if(e.isOperational) throw e;
    if(e.response?.status===429) throw new ApiError(503,'Attendance management is busy; retry the same operation later');
    if(e.response?.status===401) throw new ApiError(503,'Attendance management credentials were rejected by the service; verify the backend management API key');
    if(e.response?.status===403) throw new ApiError(503,'Attendance management request was forbidden by the service; verify HTTPS and service permissions');
    if(e.response?.status===503) throw new ApiError(503,'Attendance management service is disabled or temporarily unavailable (upstream HTTP 503)');
    if(e.response?.status===404) throw new ApiError(502,'Attendance management endpoint was not found; verify the service version and base path');
    if(e.code==='ECONNABORTED'||e.code==='ETIMEDOUT') throw new ApiError(504,'Attendance management timed out');
    if(e.code==='ECONNREFUSED') throw new ApiError(502,'Cannot connect to attendance management; verify that the Attendance backend is running on the configured port');
    if(e.code==='ENOTFOUND'||e.code==='EAI_AGAIN') throw new ApiError(502,'Attendance management hostname could not be resolved');
    throw new ApiError(502,'Attendance management is unavailable');
  }
}
function validEmployee(e,email) {
  return e===null || (e && typeof e==='object' && e.email===email && ['active','verification_pending','inactive','revoked','pending_approval'].includes(e.status) && Number.isSafeInteger(e.accessVersion) && e.accessVersion>=0 && ['approved','active','verified'].every(k=>typeof e[k]==='boolean'));
}
function sanitizeEmployee(e) {
  if(!e)return null;
  return Object.fromEntries(['employeeId','email','approved','active','verified','status','accessVersion','approvedAt','deactivatedAt','revokedAt','updatedAt'].map(k=>[k,e[k]??null]));
}
async function statuses(emails) {
  const map=new Map(),deadline=Date.now()+120000;
  for(let i=0;i<emails.length;i+=10){const batch=emails.slice(i,i+10),r=await request('POST','/status/bulk',{emails:batch},undefined,deadline);if(r.success!==true||!Array.isArray(r.data)||r.data.length!==batch.length)throw new ApiError(502,'Invalid attendance status response');for(const x of r.data){if(!batch.includes(x.email)||map.has(x.email)||!validEmployee(x.employee,x.email))throw new ApiError(502,'Invalid attendance status response');map.set(x.email,sanitizeEmployee(x.employee));}}
  return map;
}
module.exports={config,request,statuses,validEmployee,sanitizeEmployee};
