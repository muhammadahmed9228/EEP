import api from '../../../shared/services/api';
const timeout = 150000;
export const fetchMyAttendance = async month => (await api.get('/attendance/me',{params:{month},timeout})).data;
export const fetchEmployeeAttendance = async (id,month) => (await api.get(`/attendance/employees/${id}`,{params:{month},timeout})).data;
export const fetchDailyAttendance = async params => (await api.get('/attendance/daily',{params,timeout})).data;
export const fetchAttendanceReport = async params => (await api.get('/attendance/reports',{params,timeout})).data;
export const exportAttendanceReport = async params => (await api.get('/attendance/reports/export',{params,timeout,responseType:'blob'})).data;
