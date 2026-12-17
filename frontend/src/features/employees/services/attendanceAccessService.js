import api from '../../../shared/services/api';
const timeout=150000;
export const loadAttendanceAccess=()=>api.get('/attendance-access',{timeout}).then(r=>r.data.data);
export const loadAccessHistory=(params={})=>api.get('/attendance-access/history',{params,timeout}).then(r=>r.data.data);
export const submitAccessOperation=payload=>api.post('/attendance-access/operations',payload,{timeout}).then(r=>r.data.data);
export const submitAccessBulk=payload=>api.post('/attendance-access/bulk',payload,{timeout}).then(r=>r.data.data);
export const retryAccessOperation=id=>api.post(`/attendance-access/operations/${encodeURIComponent(id)}/retry`,{},{timeout}).then(r=>r.data.data);
