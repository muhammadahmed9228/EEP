import api from "../../../shared/services/api";

export const loginWithGoogle = async (credential) => {
  const response = await api.post("/auth/google", { credential });
  return response.data;
};

export const loginWithPassword = async (email, password) => {
  const response = await api.post("/auth/login", { email, password });
  return response.data;
};

export const setPasswordWithToken = async (token, password) => {
  const response = await api.post("/auth/set-password", { token, password });
  return response.data;
};

export const changeMyPassword = async (currentPassword, newPassword) => {
  const response = await api.post("/auth/change-password", {
    currentPassword,
    newPassword,
  });
  return response.data;
};

export const loginWithDevEmail = async (email, secret) => {
  const response = await api.post("/auth/dev-email", {
    email,
    secret,
  });
  return response.data;
};

export const getCurrentUser = async () => {
  const response = await api.get("/auth/me");
  return response.data;
  
};

export const logoutUser = async () => {
  const response = await api.post("/auth/logout");
  return response.data;
};

export const checkAdminAccess = async () => {
  const response = await api.get("/auth/admin-check");
  return response.data;
};
