import api from "../../../shared/services/api";

export const fetchMyAsanaStats = async (month) => {
  const params = month ? { month } : {};
  const response = await api.get("/asana-stats/me", { params });
  return response.data;
};

export const fetchEmployeeAsanaStats = async (employeeId, month) => {
  const params = month ? { month } : {};
  const response = await api.get(`/asana-stats/employees/${employeeId}`, {
    params,
  });
  return response.data;
};

// NEW: Retrieve all workspace users and their linking status
export const fetchAsanaWorkspaceUsers = async (signal) => {
  const response = await api.get("/asana-stats/asana-users", {
    signal,
  });

  return response.data.data;
};

// NEW: Retrieve statistics for any workspace user
export const fetchAsanaWorkspaceUserStats = async (
  asanaUserGid,
  month,
  signal
) => {
  const response = await api.get(
    `/asana-stats/asana-users/${asanaUserGid}`,
    {
      params: { month },
      signal,
    }
  );

  return response.data.data;
};