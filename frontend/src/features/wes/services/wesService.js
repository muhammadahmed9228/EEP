import api from "../../../shared/services/api";

export const fetchMyWes = async (month, options = {}) => {
  const params = month ? { month } : {};
  const response = await api.get("/wes/me", { params, ...options });
  return response.data;
};

export const fetchEmployeeWes = async (employeeId, month, options = {}) => {
  const params = month ? { month } : {};
  const response = await api.get(`/wes/employees/${employeeId}`, { params, ...options });
  return response.data;
};