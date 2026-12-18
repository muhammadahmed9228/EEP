import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { fetchMyWes, fetchEmployeeWes } from "./services/wesService";

const getCurrentMonth = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const extractErrorMessage = (err, fallbackMessage) => {
  return (
    err?.response?.data?.message ||
    err?.message ||
    fallbackMessage
  );
};

const initialState = {
  month: getCurrentMonth(),
  selectedEmployeeId: "me", // "me" for own WES, or employee id for HR/CEO
  wesData: null,
  loading: false,
  error: null,
};

export const getWesThunk = createAsyncThunk(
  "wes/getWes",
  async ({ employeeId, month, force = false } = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().wes;
      const targetEmployee = employeeId ?? state.selectedEmployeeId;
      const targetMonth = month ?? state.month;

      const response =
        !targetEmployee || targetEmployee === "me"
          ? await fetchMyWes(targetMonth, { forceRefresh: force })
          : await fetchEmployeeWes(targetEmployee, targetMonth, { forceRefresh: force });

      return response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        { message: extractErrorMessage(err, "Failed to load Work Efficiency Score."), status: err.status }
      );
    }
  }
);

const wesSlice = createSlice({
  name: "wes",
  initialState,
  reducers: {
    restoreWesSnapshot: (state, action) => {
      state.wesData = action.payload.data;
      state.dataKey = JSON.stringify([action.payload.employeeId, action.payload.month]);
      state.hardUntil = action.payload.data.clientCache?.hardUntil || 0;
    },
    setWesMonth: (state, action) => {
      if (action.payload) {
        if (state.month !== action.payload) { state.wesData = null; state.currentRequestId = null; }
        state.month = action.payload;
      }
    },
    setWesEmployeeId: (state, action) => {
      if (state.selectedEmployeeId !== (action.payload || 'me')) { state.wesData = null; state.currentRequestId = null; }
      state.selectedEmployeeId = action.payload || "me";
    },
    clearWesError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getWesThunk.pending, (state, action) => {
        const key = JSON.stringify([action.meta.arg?.employeeId || state.selectedEmployeeId, action.meta.arg?.month || state.month]);
        if (key !== state.dataKey || Date.now() >= (state.hardUntil || 0)) state.wesData = null;
        state.queryKey = key;
        state.currentRequestId = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(getWesThunk.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        state.dataKey = state.queryKey;
        state.hardUntil = action.payload?.clientCache?.hardUntil || (action.payload?.clientCache?.receivedAt || Date.now()) + 330000;
        state.loading = false;
        state.wesData = action.payload || null;
        state.error = null;
      })
      .addCase(getWesThunk.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.currentRequestId = null;
        if ([401,403,404,409,422].includes(action.payload?.status) || Date.now() >= (state.hardUntil || 0)) state.wesData = null;
        state.loading = false;
        state.error = action.payload?.message || action.payload || "Failed to load Work Efficiency Score.";
      });
  },
});

export const { setWesMonth, setWesEmployeeId, clearWesError, restoreWesSnapshot } = wesSlice.actions;

export default wesSlice.reducer;
