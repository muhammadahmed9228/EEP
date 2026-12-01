import api from "../../../shared/services/api";

export const fetchMyWes = async (month) => {
  const params = month ? { month } : {};
  const response = await api.get("/wes/me", { params });
  return response.data;
};

export const fetchEmployeeWes = async (employeeId, month) => {
  const params = month ? { month } : {};
  const response = await api.get(`/wes/employees/${employeeId}`, { params });
  return response.data;
};