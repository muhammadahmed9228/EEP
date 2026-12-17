import api from "../../../shared/services/api";

// Goal Library APIs
export const fetchGoalLibrary = async (params = {}) => {
  const response = await api.get("/goal-library", { params });
  return response.data;
};

export const fetchGoalTemplateById = async (id) => {
  const response = await api.get(`/goal-library/${id}`);
  return response.data;
};

export const createGoalTemplate = async (payload) => {
  const response = await api.post("/goal-library", payload);
  return response.data;
};

export const updateGoalTemplate = async (id, payload) => {
  const response = await api.patch(`/goal-library/${id}`, payload);
  return response.data;
};

export const updateGoalTemplateStatus = async (id, status) => {
  const response = await api.patch(`/goal-library/${id}/status`, { status });
  return response.data;
};

// Goal Plans APIs
export const deleteGoalTemplate = async (id) => {
  const response = await api.delete(`/goal-library/${id}`);
  return response.data;
};

// Goal Plans APIs
export const submitGoalPlan = async (payload) => {
  const response = await api.post("/goal-plans", payload);
  return response.data;
};

export const fetchMyGoalPlans = async (params = {}) => {
  const response = await api.get("/goal-plans/me", { params });
  return response.data;
};

export const fetchAllGoalPlans = async (params = {}) => {
  const response = await api.get("/goal-plans", { params });
  return response.data;
};

export const fetchGoalPlanById = async (id) => {
  const response = await api.get(`/goal-plans/${id}`);
  return response.data;
};

export const decideGoalPlan = async (id, payload) => {
  const response = await api.patch(`/goal-plans/${id}/decision`, payload);
  return response.data;
};

export const updateGoalProgress = async (id, payload) => {
  const response = await api.patch(`/goal-plans/${id}/progress`, payload);
  return response.data;
};
