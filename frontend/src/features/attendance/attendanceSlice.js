import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  fetchMyAttendance,
  fetchEmployeeAttendance,
  createAttendanceRecord,
  updateAttendanceRecord,
  submitAttendanceCorrection,
  fetchAttendanceCorrections,
  decideAttendanceCorrection,
} from "./services/attendanceService";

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
  selectedEmployeeId: "me", // "me" for own attendance, or employee id for HR/CEO
  records: [],
  summary: null,
  corrections: [],
  correctionFilters: {
    status: "",
    page: 1,
    limit: 10,
  },
  correctionPagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  },
  loading: false,
  correctionsLoading: false,
  actionLoading: false,
  error: null,
  correctionsError: null,
  actionError: null,
};

export const getAttendanceThunk = createAsyncThunk(
  "attendance/getAttendance",
  async ({ employeeId, month } = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().attendance;
      const targetEmployee = employeeId ?? state.selectedEmployeeId;
      const targetMonth = month ?? state.month;

      const response =
        !targetEmployee || targetEmployee === "me"
          ? await fetchMyAttendance(targetMonth)
          : await fetchEmployeeAttendance(targetEmployee, targetMonth);

      return response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, "Failed to load attendance records.")
      );
    }
  }
);

export const createAttendanceThunk = createAsyncThunk(
  "attendance/createAttendance",
  async (payload, { rejectWithValue }) => {
    try {
      const response = await createAttendanceRecord(payload);
      return response?.data?.record ?? response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, "Failed to create attendance record.")
      );
    }
  }
);

export const updateAttendanceThunk = createAsyncThunk(
  "attendance/updateAttendance",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const response = await updateAttendanceRecord(id, payload);
      return response?.data?.record ?? response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, "Failed to update attendance record.")
      );
    }
  }
);

export const submitCorrectionThunk = createAsyncThunk(
  "attendance/submitCorrection",
  async ({ attendanceId, payload }, { rejectWithValue }) => {
    try {
      const response = await submitAttendanceCorrection(attendanceId, payload);
      return response?.data?.correction ?? response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, "Failed to submit correction request.")
      );
    }
  }
);

export const getCorrectionsThunk = createAsyncThunk(
  "attendance/getCorrections",
  async (overrideFilters = {}, { getState, rejectWithValue }) => {
    try {
      const current = getState().attendance.correctionFilters;
      const query = {
        status:
          overrideFilters.status !== undefined
            ? overrideFilters.status
            : current.status,
        page: overrideFilters.page ?? current.page,
        limit: overrideFilters.limit ?? current.limit,
      };
      const response = await fetchAttendanceCorrections(query);
      return response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, "Failed to load correction requests.")
      );
    }
  }
);

export const decideCorrectionThunk = createAsyncThunk(
  "attendance/decideCorrection",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const response = await decideAttendanceCorrection(id, payload);
      return response?.data?.correction ?? response?.data ?? response;
    } catch (err) {
      return rejectWithValue(
        extractErrorMessage(err, "Failed to process correction decision.")
      );
    }
  }
);

const attendanceSlice = createSlice({
  name: "attendance",
  initialState,
  reducers: {
    setAttendanceMonth: (state, action) => {
      if (action.payload) {
        state.month = action.payload;
      }
    },
    setAttendanceEmployeeId: (state, action) => {
      state.selectedEmployeeId = action.payload || "me";
    },
    setCorrectionFilters: (state, action) => {
      state.correctionFilters = {
        ...state.correctionFilters,
        ...action.payload,
        page: action.payload?.page ?? 1,
      };
    },
    setCorrectionPage: (state, action) => {
      state.correctionFilters.page = action.payload;
    },
    clearAttendanceActionError: (state) => {
      state.actionError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Get Attendance
      .addCase(getAttendanceThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getAttendanceThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.records = action.payload?.records ?? [];
        state.summary = action.payload?.summary ?? null;
        if (action.payload?.month) {
          state.month = action.payload.month;
        }
        state.error = null;
      })
      .addCase(getAttendanceThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to load attendance records.";
      })

      // Create Attendance
      .addCase(createAttendanceThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(createAttendanceThunk.fulfilled, (state) => {
        state.actionLoading = false;
        state.actionError = null;
      })
      .addCase(createAttendanceThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError =
          action.payload || "Failed to create attendance record.";
      })

      // Update Attendance
      .addCase(updateAttendanceThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(updateAttendanceThunk.fulfilled, (state) => {
        state.actionLoading = false;
        state.actionError = null;
      })
      .addCase(updateAttendanceThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError =
          action.payload || "Failed to update attendance record.";
      })

      // Submit Correction
      .addCase(submitCorrectionThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(submitCorrectionThunk.fulfilled, (state) => {
        state.actionLoading = false;
        state.actionError = null;
      })
      .addCase(submitCorrectionThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError =
          action.payload || "Failed to submit correction request.";
      })

      // Get Corrections
      .addCase(getCorrectionsThunk.pending, (state) => {
        state.correctionsLoading = true;
        state.correctionsError = null;
      })
      .addCase(getCorrectionsThunk.fulfilled, (state, action) => {
        state.correctionsLoading = false;
        state.corrections = action.payload?.corrections ?? [];
        if (action.payload?.pagination) {
          state.correctionPagination = action.payload.pagination;
        }
        state.correctionsError = null;
      })
      .addCase(getCorrectionsThunk.rejected, (state, action) => {
        state.correctionsLoading = false;
        state.correctionsError =
          action.payload || "Failed to load correction requests.";
      })

      // Decide Correction
      .addCase(decideCorrectionThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(decideCorrectionThunk.fulfilled, (state) => {
        state.actionLoading = false;
        state.actionError = null;
      })
      .addCase(decideCorrectionThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError =
          action.payload || "Failed to process correction decision.";
      });
  },
});

export const {
  setAttendanceMonth,
  setAttendanceEmployeeId,
  setCorrectionFilters,
  setCorrectionPage,
  clearAttendanceActionError,
} = attendanceSlice.actions;

export default attendanceSlice.reducer;