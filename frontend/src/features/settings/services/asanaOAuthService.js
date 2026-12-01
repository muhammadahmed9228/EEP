import api from "../../../shared/services/api";

export const getAsanaConnectionStatus = async () => {
  const response = await api.get("/asana-oauth/status");
  return response.data;
};

export const getAsanaConnectUrl = async () => {
  const response = await api.get("/asana-oauth/connect");
  return response.data;
};

export const disconnectAsana = async () => {
  const response = await api.post("/asana-oauth/disconnect");
  return response.data;
};
