import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  fetchGoalLibrary,
  fetchGoalTemplateById,
  createGoalTemplate,
  updateGoalTemplate,
  updateGoalTemplateStatus,
  deleteGoalTemplate,
  submitGoalPlan,
  fetchMyGoalPlans,
  fetchAllGoalPlans,
  fetchGoalPlanById,
  decideGoalPlan,
  updateGoalProgress,
} from "./services/goalService";

const cleanParams = (obj) => {
  const cleaned = { ...obj };
  Object.keys(cleaned).forEach((key) => {
    if (
      cleaned[key] === "" ||
      cleaned[key] === undefined ||
      cleaned[key] === null
    ) {
      delete cleaned[key];
    }
  });
  return cleaned;
};

const initialState = {
  // Goal Library
  goals: [],
  libraryPagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
  libraryFilters: {
    search: "",
    type: "",
    status: "",
  },
  selectedTemplate: null,

  // Employee Own Goal Plans
  myPlans: [],

  // HR/CEO Approval Queue
  allPlans: [],
  plansPagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
  plansFilters: {
    type: "",
    status: "",
    period: "",
  },

  // Single Plan Details
  selectedPlan: null,

  // States
  libraryLoading: false,
  plansLoading: false,
  planDetailsLoading: false,
  actionLoading: false,
  error: null,
  actionError: null,
};

// Library Thunks
export const getGoalLibraryThunk = createAsyncThunk(
  "goals/getGoalLibrary",
  async (params = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().goals;
      const query = cleanParams({
        page: params.page ?? state.libraryPagination.page,
        limit: params.limit ?? state.libraryPagination.limit,
        search:
          params.search !== undefined
            ? params.search
            : state.libraryFilters.search,
        type:
          params.type !== undefined ? params.type : state.libraryFilters.type,
        status:
          params.status !== undefined
            ? params.status
            : state.libraryFilters.status,
      });
      const res = await fetchGoalLibrary(query);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load goal library.");
    }
  }
);

export const getGoalTemplateByIdThunk = createAsyncThunk(
  "goals/getGoalTemplateById",
  async (id, { rejectWithValue }) => {
    try {
      const res = await fetchGoalTemplateById(id);
      return res.data?.goal || res.data?.template || res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load goal template.");
    }
  }
);

export const createGoalTemplateThunk = createAsyncThunk(
  "goals/createGoalTemplate",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await createGoalTemplate(payload);
      return res.data?.goal || res.data?.template || res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to create goal template.");
    }
  }
);

export const updateGoalTemplateThunk = createAsyncThunk(
  "goals/updateGoalTemplate",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const res = await updateGoalTemplate(id, payload);
      return res.data?.goal || res.data?.template || res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to update goal template.");
    }
  }
);

export const updateGoalTemplateStatusThunk = createAsyncThunk(
  "goals/updateGoalTemplateStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const res = await updateGoalTemplateStatus(id, status);
      return res.data?.goal || res.data?.template || res.data;
    } catch (err) {
      return rejectWithValue(
        err.message || "Failed to update template status."
      );
    }
  }
);

export const deleteGoalTemplateThunk = createAsyncThunk(
  "goals/deleteGoalTemplate",
  async (id, { rejectWithValue }) => {
    try {
      const res = await deleteGoalTemplate(id);
      return res.data.id;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to delete goal template.");
    }
  }
);

// Goal Plans Thunks
export const submitGoalPlanThunk = createAsyncThunk(
  "goals/submitGoalPlan",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await submitGoalPlan(payload);
      return res.data?.plan || res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to submit goal plan.");
    }
  }
);

export const getMyGoalPlansThunk = createAsyncThunk(
  "goals/getMyGoalPlans",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await fetchMyGoalPlans(cleanParams(params));
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load your goal plans.");
    }
  }
);

export const getAllGoalPlansThunk = createAsyncThunk(
  "goals/getAllGoalPlans",
  async (params = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().goals;
      const query = cleanParams({
        page: params.page ?? state.plansPagination.page,
        limit: params.limit ?? state.plansPagination.limit,
        type:
          params.type !== undefined ? params.type : state.plansFilters.type,
        status:
          params.status !== undefined
            ? params.status
            : state.plansFilters.status,
        period:
          params.period !== undefined
            ? params.period
            : state.plansFilters.period,
      });
      const res = await fetchAllGoalPlans(query);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load goal plans.");
    }
  }
);

export const getGoalPlanByIdThunk = createAsyncThunk(
  "goals/getGoalPlanById",
  async (id, { rejectWithValue }) => {
    try {
      const res = await fetchGoalPlanById(id);
      return res.data?.plan || res.data;
    } catch (err) {
      return rejectWithValue(
        err.message || "Failed to load goal plan details."
      );
    }
  }
);

export const decideGoalPlanThunk = createAsyncThunk(
  "goals/decideGoalPlan",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const res = await decideGoalPlan(id, payload);
      return res.data?.plan || res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to process plan decision.");
    }
  }
);

export const updateGoalProgressThunk = createAsyncThunk(
  "goals/updateGoalProgress",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const res = await updateGoalProgress(id, payload);
      return res.data?.plan || res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to update goal progress.");
    }
  }
);

const goalSlice = createSlice({
  name: "goals",
  initialState,
  reducers: {
    setLibraryFilters: (state, action) => {
      state.libraryFilters = { ...state.libraryFilters, ...action.payload };
      state.libraryPagination.page = 1;
    },
    setLibraryPage: (state, action) => {
      state.libraryPagination.page = action.payload;
    },
    setPlansFilters: (state, action) => {
      state.plansFilters = { ...state.plansFilters, ...action.payload };
      state.plansPagination.page = 1;
    },
    setPlansPage: (state, action) => {
      state.plansPagination.page = action.payload;
    },
    clearGoalErrors: (state) => {
      state.error = null;
      state.actionError = null;
    },
    clearSelectedPlan: (state) => {
      state.selectedPlan = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Library List
      .addCase(getGoalLibraryThunk.pending, (state) => {
        state.libraryLoading = true;
        state.error = null;
      })
      .addCase(getGoalLibraryThunk.fulfilled, (state, action) => {
        state.libraryLoading = false;
        state.goals = action.payload?.goals ?? [];
        if (action.payload?.pagination) {
          state.libraryPagination = action.payload.pagination;
        }
      })
      .addCase(getGoalLibraryThunk.rejected, (state, action) => {
        state.libraryLoading = false;
        state.error = action.payload;
      })

      // Single Template
      .addCase(getGoalTemplateByIdThunk.pending, (state) => {
        state.libraryLoading = true;
        state.error = null;
      })
      .addCase(getGoalTemplateByIdThunk.fulfilled, (state, action) => {
        state.libraryLoading = false;
        state.selectedTemplate = action.payload;
      })
      .addCase(getGoalTemplateByIdThunk.rejected, (state, action) => {
        state.libraryLoading = false;
        state.error = action.payload;
      })

      // Create Template
      .addCase(createGoalTemplateThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(createGoalTemplateThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        if (action.payload) {
          state.goals = [action.payload, ...state.goals];
        }
      })
      .addCase(createGoalTemplateThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // Update Template
      .addCase(updateGoalTemplateThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(updateGoalTemplateThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        if (updated) {
          const targetId = updated.id || updated._id;
          state.goals = state.goals.map((g) =>
            (g.id || g._id) === targetId ? updated : g
          );
          if (
            state.selectedTemplate &&
            (state.selectedTemplate.id || state.selectedTemplate._id) ===
              targetId
          ) {
            state.selectedTemplate = updated;
          }
        }
      })
      .addCase(updateGoalTemplateThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // Archive / Reactivate Template
      .addCase(updateGoalTemplateStatusThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(updateGoalTemplateStatusThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        if (updated) {
          const targetId = updated.id || updated._id;
          state.goals = state.goals.map((g) =>
            (g.id || g._id) === targetId ? updated : g
          );
        }
      })
      .addCase(updateGoalTemplateStatusThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      .addCase(deleteGoalTemplateThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(deleteGoalTemplateThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.goals = state.goals.filter((g) => (g.id || g._id) !== action.payload);
        if ((state.selectedTemplate?.id || state.selectedTemplate?._id) === action.payload) state.selectedTemplate = null;
        state.libraryPagination.total = Math.max(0, state.libraryPagination.total - 1);
        state.libraryPagination.totalPages = Math.ceil(state.libraryPagination.total / state.libraryPagination.limit);
        state.libraryPagination.page = Math.min(state.libraryPagination.page, Math.max(1, state.libraryPagination.totalPages));
      })
      .addCase(deleteGoalTemplateThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // Submit Plan
      .addCase(submitGoalPlanThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(submitGoalPlanThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        if (action.payload) {
          const targetId = action.payload.id || action.payload._id;
          const exists = state.myPlans.some(
            (p) => (p.id || p._id) === targetId
          );
          state.myPlans = exists
            ? state.myPlans.map((p) =>
                (p.id || p._id) === targetId ? action.payload : p
              )
            : [action.payload, ...state.myPlans];
        }
      })
      .addCase(submitGoalPlanThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // My Goal Plans
      .addCase(getMyGoalPlansThunk.pending, (state) => {
        state.plansLoading = true;
        state.error = null;
      })
      .addCase(getMyGoalPlansThunk.fulfilled, (state, action) => {
        state.plansLoading = false;
        state.myPlans = Array.isArray(action.payload)
          ? action.payload
          : action.payload?.plans ?? [];
      })
      .addCase(getMyGoalPlansThunk.rejected, (state, action) => {
        state.plansLoading = false;
        state.error = action.payload;
      })

      // All Goal Plans (HR/CEO)
      .addCase(getAllGoalPlansThunk.pending, (state) => {
        state.plansLoading = true;
        state.error = null;
      })
      .addCase(getAllGoalPlansThunk.fulfilled, (state, action) => {
        state.plansLoading = false;
        state.allPlans = action.payload?.plans ?? [];
        if (action.payload?.pagination) {
          state.plansPagination = action.payload.pagination;
        }
      })
      .addCase(getAllGoalPlansThunk.rejected, (state, action) => {
        state.plansLoading = false;
        state.error = action.payload;
      })

      // Single Plan Details
      .addCase(getGoalPlanByIdThunk.pending, (state) => {
        state.planDetailsLoading = true;
        state.error = null;
      })
      .addCase(getGoalPlanByIdThunk.fulfilled, (state, action) => {
        state.planDetailsLoading = false;
        state.selectedPlan = action.payload;
      })
      .addCase(getGoalPlanByIdThunk.rejected, (state, action) => {
        state.planDetailsLoading = false;
        state.error = action.payload;
      })

      // Approve / Reject Decision
      .addCase(decideGoalPlanThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(decideGoalPlanThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        if (updated) {
          const targetId = updated.id || updated._id;
          state.allPlans = state.allPlans.map((p) =>
            (p.id || p._id) === targetId ? updated : p
          );
          if (
            state.selectedPlan &&
            (state.selectedPlan.id || state.selectedPlan._id) === targetId
          ) {
            state.selectedPlan = updated;
          }
        }
      })
      .addCase(decideGoalPlanThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // Update Goal Progress
      .addCase(updateGoalProgressThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(updateGoalProgressThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        if (updated) {
          const targetId = updated.id || updated._id;
          state.myPlans = state.myPlans.map((p) =>
            (p.id || p._id) === targetId ? updated : p
          );
          if (
            state.selectedPlan &&
            (state.selectedPlan.id || state.selectedPlan._id) === targetId
          ) {
            state.selectedPlan = updated;
          }
        }
      })
      .addCase(updateGoalProgressThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      });
  },
});

export const {
  setLibraryFilters,
  setLibraryPage,
  setPlansFilters,
  setPlansPage,
  clearGoalErrors,
  clearSelectedPlan,
} = goalSlice.actions;

export default goalSlice.reducer;
