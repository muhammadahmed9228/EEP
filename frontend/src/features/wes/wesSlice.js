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
  async ({ employeeId, month } = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().wes;
      const targetEmployee = employeeId ?? state.selectedEmployeeId;
      const targetMonth = month ?? state.month;

      const response =
        !targetEmployee || targetEmployee === "me"
          ? await fetchMyWes(targetMonth)
          : await fetchEmployeeWes(targetEmployee, targetMonth);

      return response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, "Failed to load Work Efficiency Score.")
      );
    }
  }
);

const wesSlice = createSlice({
  name: "wes",
  initialState,
  reducers: {
    setWesMonth: (state, action) => {
      if (action.payload) {
        state.month = action.payload;
      }
    },
    setWesEmployeeId: (state, action) => {
      state.selectedEmployeeId = action.payload || "me";
    },
    clearWesError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getWesThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getWesThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.wesData = action.payload || null;
        if (action.payload?.month) {
          state.month = action.payload.month;
        }
        state.error = null;
      })
      .addCase(getWesThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to load Work Efficiency Score.";
      });
  },
});

export const { setWesMonth, setWesEmployeeId, clearWesError } = wesSlice.actions;

export default wesSlice.reducer;