import api from "../../../shared/services/api";

export const fetchMyProfile = async () => {
  const response = await api.get("/employees/me");
  return response.data;
};

export const fetchEmployees = async (params = {}, options = {}) => {
  const response = await api.get("/employees", { params, ...options });
  return response.data;
};

export const fetchEmployeeById = async (id) => {
  const response = await api.get(`/employees/${id}`);
  return response.data;
};

export const createEmployee = async (payload) => {
  const response = await api.post("/employees/manage", payload);
  return response.data;
};

export const updateEmployee = async (id, payload) => {
  const response = await api.patch(`/employees/manage/${id}`, payload);
  return response.data;
};

export const updateEmployeeStatus = async (id, status) => {
  const response = await api.patch(`/employees/manage/${id}/status`, { status });
  return response.data;
};

export const generateEmployeeInviteLink = async (id) => {
  const response = await api.post(`/employees/manage/${id}/invite-link`);
  return response.data;
};

export const previewEmployeeCsv = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/employees/manage/import/preview", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const importEmployeeCsv = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/employees/manage/import", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const fetchAsanaWorkspaces = async () => {
  const response = await api.get("/employees/asana/workspaces");
  return response.data;
};

export const previewAsanaSync = async (workspaceGid, includeGuests = false) => {
  const response = await api.get(`/employees/asana/workspaces/${workspaceGid}/preview`, {
    params: includeGuests ? { includeGuests: true } : undefined,
  });
  return response.data;
};

export const syncAsanaWorkspace = async (workspaceGid, includeGuests = false) => {
  const response = await api.post(`/employees/asana/workspaces/${workspaceGid}/sync`, {
    includeGuests,
  });
  return response.data;
};

export const importAndSyncAsanaWorkspace = async (workspaceGid, includeGuests = false) => {
  const response = await api.post(`/employees/asana/workspaces/${workspaceGid}/import-sync`, {
    includeGuests,
  });
  return response.data;
};

export const fetchAuditLogs = async (params = {}) => {
  const response = await api.get("/audit", { params });
  return response.data;
};
