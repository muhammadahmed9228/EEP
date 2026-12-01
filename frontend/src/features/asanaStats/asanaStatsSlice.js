import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  fetchMyAsanaStats,
  fetchEmployeeAsanaStats,
} from "./services/asanaStatsService";

const getCurrentMonth = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const extractErrorInfo = (err, fallbackMessage) => {
  const status = err?.response?.status || err?.status || null;
  const backendCode =
    err?.response?.data?.code || err?.response?.data?.errorCode || null;
  const message =
    err?.response?.data?.message || err?.message || fallbackMessage;

  const isUnlinked =
    status === 409 ||
    backendCode === "ASANA_NOT_LINKED" ||
    /asana.*(not linked|unlinked|no workspace|missing gid)/i.test(message);

  return {
    message,
    status,
    isUnlinked,
  };
};

const initialState = {
  month: getCurrentMonth(),
  selectedEmployeeId: "me", // "me" for own stats, or employee id for HR/CEO
  stats: null,
  taskStatusFilter: "all",
  currentRequestId: null,
  loading: false,
  error: null,
  errorStatus: null,
  isAsanaUnlinked: false,
};

export const getAsanaStatsThunk = createAsyncThunk(
  "asanaStats/getAsanaStats",
  async ({ employeeId, month } = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().asanaStats;
      const targetEmployee = employeeId ?? state.selectedEmployeeId;
      const targetMonth = month ?? state.month;

      const response =
        !targetEmployee || targetEmployee === "me"
          ? await fetchMyAsanaStats(targetMonth)
          : await fetchEmployeeAsanaStats(targetEmployee, targetMonth);

      return response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorInfo(err, "Failed to load Asana task statistics.")
      );
    }
  }
);

const asanaStatsSlice = createSlice({
  name: "asanaStats",
  initialState,
  reducers: {
    setSelectedMonth: (state, action) => {
      state.month = action.payload;
    },
    setSelectedEmployeeId: (state, action) => {
      state.selectedEmployeeId = action.payload || "me";
      state.taskStatusFilter = "all";
    },
    setTaskStatusFilter: (state, action) => {
      state.taskStatusFilter = action.payload || "all";
    },
    clearAsanaStatsError: (state) => {
      state.error = null;
      state.errorStatus = null;
      state.isAsanaUnlinked = false;
    },
  },
  extraReducers: (builder) => {
  builder
    .addCase(getAsanaStatsThunk.pending, (state, action) => {
      state.loading = true;
      state.stats = null;
      state.error = null;
      state.errorStatus = null;
      state.isAsanaUnlinked = false;
      state.currentRequestId = action.meta.requestId;
    })

    .addCase(getAsanaStatsThunk.fulfilled, (state, action) => {
      if (state.currentRequestId !== action.meta.requestId) {
        return;
      }

      state.loading = false;
      state.currentRequestId = null;
      state.stats = action.payload || null;
      state.error = null;
      state.errorStatus = null;
      state.isAsanaUnlinked = false;
    })

    .addCase(getAsanaStatsThunk.rejected, (state, action) => {
      if (state.currentRequestId !== action.meta.requestId) {
        return;
      }

      state.loading = false;
      state.currentRequestId = null;

      const payload = action.payload || {};

      state.error =
        typeof payload === "string"
          ? payload
          : payload.message || "Failed to load Asana task statistics.";

      state.errorStatus =
        typeof payload === "object" ? payload.status : null;

      state.isAsanaUnlinked =
        typeof payload === "object"
          ? Boolean(payload.isUnlinked)
          : false;
    });
},
});

export const {
  setSelectedMonth,
  setSelectedEmployeeId,
  setTaskStatusFilter,
  clearAsanaStatsError,
} = asanaStatsSlice.actions;

export default asanaStatsSlice.reducer;