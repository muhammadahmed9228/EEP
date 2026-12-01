import api from "../../../shared/services/api";

export const fetchMyAttendance = async (month) => {
  const params = month ? { month } : {};
  const response = await api.get("/attendance/me", { params });
  return response.data;
};

export const fetchEmployeeAttendance = async (employeeId, month) => {
  const params = month ? { month } : {};
  const response = await api.get(`/attendance/employees/${employeeId}`, {
    params,
  });
  return response.data;
};

export const createAttendanceRecord = async (payload) => {
  const response = await api.post("/attendance", payload);
  return response.data;
};

export const updateAttendanceRecord = async (id, payload) => {
  const response = await api.patch(`/attendance/${id}`, payload);
  return response.data;
};

export const submitAttendanceCorrection = async (attendanceId, payload) => {
  const response = await api.post(
    `/attendance/${attendanceId}/corrections`,
    payload
  );
  return response.data;
};

export const fetchAttendanceCorrections = async ({
  status,
  page = 1,
  limit = 10,
} = {}) => {
  const params = { page, limit };
  if (status) params.status = status;
  const response = await api.get("/attendance/corrections", { params });
  return response.data;
};

export const decideAttendanceCorrection = async (correctionId, payload) => {
  const response = await api.patch(
    `/attendance/corrections/${correctionId}/decision`,
    payload
  );
  return response.data;
};