import api from "../../../shared/services/api";

export const loginWithGoogle = async (credential) => {
  const response = await api.post("/auth/google", { credential });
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
