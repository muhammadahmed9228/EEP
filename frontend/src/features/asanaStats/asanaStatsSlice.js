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
  async ({ employeeId, month, force = false } = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().asanaStats;
      const targetEmployee = employeeId ?? state.selectedEmployeeId;
      const targetMonth = month ?? state.month;

      const response =
        !targetEmployee || targetEmployee === "me"
          ? await fetchMyAsanaStats(targetMonth, { forceRefresh: force })
          : await fetchEmployeeAsanaStats(targetEmployee, targetMonth, { forceRefresh: force });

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
    restoreAsanaSnapshot: (state, action) => {
      state.stats = action.payload.data;
      state.dataKey = JSON.stringify([action.payload.employeeId, action.payload.month]);
      state.hardUntil = action.payload.data.clientCache?.hardUntil || 0;
    },
    setSelectedMonth: (state, action) => {
      if (state.month !== action.payload) { state.stats = null; state.currentRequestId = null; }
      state.month = action.payload;
    },
    setSelectedEmployeeId: (state, action) => {
      if (state.selectedEmployeeId !== (action.payload || 'me')) { state.stats = null; state.currentRequestId = null; }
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
      const key = JSON.stringify([action.meta.arg?.employeeId || state.selectedEmployeeId, action.meta.arg?.month || state.month]);
      if (state.dataKey !== key || Date.now() >= (state.hardUntil || 0)) state.stats = null;
      state.queryKey = key;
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
      state.dataKey = state.queryKey;
      state.hardUntil = action.payload?.clientCache?.hardUntil || (action.payload?.clientCache?.receivedAt || Date.now()) + 330000;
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

      if ([401,403,404,409,422].includes(state.errorStatus) || Date.now() >= (state.hardUntil || 0)) state.stats = null;
      state.isAsanaUnlinked =
        typeof payload === "object"
          ? Boolean(payload.isUnlinked)
          : false;
    });
},
});

export const {
  restoreAsanaSnapshot,
  setSelectedMonth,
  setSelectedEmployeeId,
  setTaskStatusFilter,
  clearAsanaStatsError,
} = asanaStatsSlice.actions;

export default asanaStatsSlice.reducer;
