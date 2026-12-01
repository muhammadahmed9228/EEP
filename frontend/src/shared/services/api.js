import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED"
        ? "Request timed out. Please try again."
        : !error.response
          ? "Unable to reach the server. Please check your connection."
          : "Something went wrong. Please try again.");

    return Promise.reject({
      status: status ?? null,
      message,
      data: error.response?.data ?? null,
    });
  }
);

export default api;