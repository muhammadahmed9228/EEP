import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  fetchMyProfile,
  fetchEmployees,
  fetchEmployeeById,
  createEmployee,
  updateEmployee,
  updateEmployeeStatus,
  previewEmployeeCsv,
  importEmployeeCsv,
  fetchAsanaWorkspaces,
  previewAsanaSync,
  syncAsanaWorkspace,
  importAndSyncAsanaWorkspace,
  fetchAuditLogs,
} from "./services/employeeService";

const initialState = {
  employees: [],
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  },
  filters: {
    search: "",
    role: "",
    status: "",
  },
  selectedEmployee: null,
  myProfile: null,

  csvPreview: null,
  csvImportResult: null,

  asanaWorkspaces: [],
  asanaPreview: null,
  asanaSyncResult: null,

  auditLogs: [],
  auditPagination: {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  },
  auditActionFilter: "",
  auditFilters: { search: "", from: "", to: "" },
  auditActions: [],
  auditRequestId: null,
  directoryRequestId: null,

  loading: false,
  actionLoading: false,
  csvLoading: false,
  asanaLoading: false,
  auditLoading: false,
  error: null,
  actionError: null,
};

export const getMyProfileThunk = createAsyncThunk(
  "employees/getMyProfile",
  async (_, { rejectWithValue }) => {
    try {
      const res = await fetchMyProfile();
      return res.data.employee;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load profile.");
    }
  }
);

export const getEmployeesThunk = createAsyncThunk(
  "employees/getEmployees",
  async (params = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().employees;
      const query = {
        page: params.page ?? state.pagination.page,
        limit: params.limit ?? state.pagination.limit,
        search: params.search !== undefined ? params.search : state.filters.search,
        role: params.role !== undefined ? params.role : state.filters.role,
        status: params.status !== undefined ? params.status : state.filters.status,
      };
      Object.keys(query).forEach((key) => {
        if (query[key] === "" || query[key] === undefined || query[key] === null) {
          delete query[key];
        }
      });
        const res = await fetchEmployees(query, { forceRefresh: params.force === true });
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load employees.");
    }
  }
);

export const getEmployeeByIdThunk = createAsyncThunk(
  "employees/getEmployeeById",
  async (id, { rejectWithValue }) => {
    try {
      const res = await fetchEmployeeById(id);
      return res.data.employee;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load employee details.");
    }
  }
);

export const createEmployeeThunk = createAsyncThunk(
  "employees/createEmployee",
  async (payload, { rejectWithValue }) => {
    try {
      const res = await createEmployee(payload);
      return res.data.employee;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to create employee.");
    }
  }
);

export const updateEmployeeThunk = createAsyncThunk(
  "employees/updateEmployee",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const res = await updateEmployee(id, payload);
      return res.data.employee;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to update employee.");
    }
  }
);

export const updateEmployeeStatusThunk = createAsyncThunk(
  "employees/updateEmployeeStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const res = await updateEmployeeStatus(id, status);
      return { ...res.data.employee, attendanceSync: res.data.attendanceSync };
    } catch (err) {
      return rejectWithValue(err.message || "Failed to update status.");
    }
  }
);

export const previewCsvThunk = createAsyncThunk(
  "employees/previewCsv",
  async (file, { rejectWithValue }) => {
    try {
      const res = await previewEmployeeCsv(file);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to preview CSV.");
    }
  }
);

export const importCsvThunk = createAsyncThunk(
  "employees/importCsv",
  async (file, { rejectWithValue }) => {
    try {
      const res = await importEmployeeCsv(file);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to import CSV.");
    }
  }
);

export const getAsanaWorkspacesThunk = createAsyncThunk(
  "employees/getAsanaWorkspaces",
  async (_, { rejectWithValue }) => {
    try {
      const res = await fetchAsanaWorkspaces();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to fetch Asana workspaces.");
    }
  }
);

export const previewAsanaThunk = createAsyncThunk(
  "employees/previewAsana",
  async (arg, { rejectWithValue }) => {
    try {
      const workspaceGid = typeof arg === "string" ? arg : arg.workspaceGid;
      const includeGuests = typeof arg === "object" ? Boolean(arg.includeGuests) : false;
      const res = await previewAsanaSync(workspaceGid, includeGuests);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to preview Asana sync.");
    }
  }
);

export const syncAsanaThunk = createAsyncThunk(
  "employees/syncAsana",
  async (arg, { rejectWithValue }) => {
    try {
      const workspaceGid = typeof arg === "string" ? arg : arg.workspaceGid;
      const includeGuests = typeof arg === "object" ? Boolean(arg.includeGuests) : false;
      const res = await syncAsanaWorkspace(workspaceGid, includeGuests);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to sync Asana workspace.");
    }
  }
);

export const importAndSyncAsanaThunk = createAsyncThunk(
  "employees/importAndSyncAsana",
  async (arg, { rejectWithValue }) => {
    try {
      const workspaceGid = typeof arg === "string" ? arg : arg.workspaceGid;
      const includeGuests = typeof arg === "object" ? Boolean(arg.includeGuests) : false;
      const res = await importAndSyncAsanaWorkspace(workspaceGid, includeGuests);
      return res.data;
    } catch (err) {
      return rejectWithValue(
        err.message || "Failed to add and sync Asana workspace members."
      );
    }
  }
);

export const getAuditLogsThunk = createAsyncThunk(
  "employees/getAuditLogs",
  async (params = {}, { getState, rejectWithValue }) => {
    try {
      const state = getState().employees;
      const query = {
        page: params.page ?? state.auditPagination.page,
        ...state.auditFilters,
        limit: params.limit ?? state.auditPagination.limit,
        action: params.action !== undefined ? params.action : state.auditActionFilter,
      };
      if (!query.action) delete query.action;
      const res = await fetchAuditLogs(query);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.message || "Failed to load audit logs.");
    }
  }
);

const employeeSlice = createSlice({
  name: "employees",
  initialState,
  reducers: {
    setEmployeeFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
      state.pagination.page = 1;
    },
    setEmployeePage: (state, action) => {
      state.pagination.page = action.payload;
    },
    setAuditActionFilter: (state, action) => {
      state.auditActionFilter = action.payload;
      state.auditPagination.page = 1;
    },
    setAuditFilters: (state, action) => {
      state.auditFilters = action.payload;
      state.auditPagination.page = 1;
    },
    setAuditPage: (state, action) => {
      state.auditPagination.page = action.payload;
    },
    clearEmployeeErrors: (state) => {
      state.error = null;
      state.actionError = null;
    },
    clearCsvState: (state) => {
      state.csvPreview = null;
      state.csvImportResult = null;
      state.actionError = null;
    },
    clearAsanaPreview: (state) => {
      state.asanaPreview = null;
      state.asanaSyncResult = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // My Profile
      .addCase(getMyProfileThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getMyProfileThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.myProfile = action.payload;
      })
      .addCase(getMyProfileThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Directory
      .addCase(getEmployeesThunk.pending, (state, action) => {
        state.directoryRequestId = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(getEmployeesThunk.fulfilled, (state, action) => {
        if (state.directoryRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.employees = action.payload?.employees ?? [];
          state.directoryCache = action.payload?.clientCache || null;
        if (action.payload?.pagination) {
          state.pagination = action.payload.pagination;
        }
      })
      .addCase(getEmployeesThunk.rejected, (state, action) => {
        if (state.directoryRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.error = action.payload;
      })

      // Single Employee
      .addCase(getEmployeeByIdThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getEmployeeByIdThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedEmployee = action.payload;
      })
      .addCase(getEmployeeByIdThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Create
      .addCase(createEmployeeThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(createEmployeeThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        if (action.payload) {
          state.employees = [action.payload, ...state.employees];
        }
      })
      .addCase(createEmployeeThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // Update
      .addCase(updateEmployeeThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(updateEmployeeThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        if (updated) {
          const targetId = updated.id || updated._id;
          state.employees = state.employees.map((emp) =>
            (emp.id || emp._id) === targetId ? updated : emp
          );
          if (
            state.selectedEmployee &&
            (state.selectedEmployee.id || state.selectedEmployee._id) === targetId
          ) {
            state.selectedEmployee = updated;
          }
        }
      })
      .addCase(updateEmployeeThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // Status
      .addCase(updateEmployeeStatusThunk.pending, (state) => {
        state.actionLoading = true;
        state.actionError = null;
      })
      .addCase(updateEmployeeStatusThunk.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        if (updated) {
          const targetId = updated.id || updated._id;
          state.employees = state.employees.map((emp) =>
            (emp.id || emp._id) === targetId ? updated : emp
          );
          if (
            state.selectedEmployee &&
            (state.selectedEmployee.id || state.selectedEmployee._id) === targetId
          ) {
            state.selectedEmployee = updated;
          }
        }
      })
      .addCase(updateEmployeeStatusThunk.rejected, (state, action) => {
        state.actionLoading = false;
        state.actionError = action.payload;
      })

      // CSV Preview & Import
      .addCase(previewCsvThunk.pending, (state) => {
        state.csvLoading = true;
        state.actionError = null;
      })
      .addCase(previewCsvThunk.fulfilled, (state, action) => {
        state.csvLoading = false;
        state.csvPreview = action.payload;
      })
      .addCase(previewCsvThunk.rejected, (state, action) => {
        state.csvLoading = false;
        state.actionError = action.payload;
      })
      .addCase(importCsvThunk.pending, (state) => {
        state.csvLoading = true;
        state.actionError = null;
      })
      .addCase(importCsvThunk.fulfilled, (state, action) => {
        state.csvLoading = false;
        state.csvImportResult = action.payload;
      })
      .addCase(importCsvThunk.rejected, (state, action) => {
        state.csvLoading = false;
        state.actionError = action.payload;
      })

      // Asana
      .addCase(getAsanaWorkspacesThunk.pending, (state) => {
        state.asanaLoading = true;
        state.actionError = null;
      })
      .addCase(getAsanaWorkspacesThunk.fulfilled, (state, action) => {
        state.asanaLoading = false;
        state.asanaWorkspaces = Array.isArray(action.payload)
          ? action.payload
          : action.payload?.workspaces ?? [];
      })
      .addCase(getAsanaWorkspacesThunk.rejected, (state, action) => {
        state.asanaLoading = false;
        state.actionError = action.payload;
      })
      .addCase(previewAsanaThunk.pending, (state) => {
        state.asanaLoading = true;
        state.actionError = null;
      })
      .addCase(previewAsanaThunk.fulfilled, (state, action) => {
        state.asanaLoading = false;
        state.asanaPreview = action.payload;
      })
      .addCase(previewAsanaThunk.rejected, (state, action) => {
        state.asanaLoading = false;
        state.actionError = action.payload;
      })
      .addCase(syncAsanaThunk.pending, (state) => {
        state.asanaLoading = true;
        state.actionError = null;
      })
      .addCase(syncAsanaThunk.fulfilled, (state, action) => {
        state.asanaLoading = false;
        state.asanaSyncResult = action.payload;
      })
      .addCase(syncAsanaThunk.rejected, (state, action) => {
        state.asanaLoading = false;
        state.actionError = action.payload;
      })
      .addCase(importAndSyncAsanaThunk.pending, (state) => {
        state.asanaLoading = true;
        state.actionError = null;
      })
      .addCase(importAndSyncAsanaThunk.fulfilled, (state, action) => {
        state.asanaLoading = false;
        state.asanaSyncResult = action.payload;
      })
      .addCase(importAndSyncAsanaThunk.rejected, (state, action) => {
        state.asanaLoading = false;
        state.actionError = action.payload;
      })

      // Audit Logs
      .addCase(getAuditLogsThunk.pending, (state, action) => {
        state.auditRequestId = action.meta.requestId;
        state.auditLoading = true;
        state.error = null;
      })
      .addCase(getAuditLogsThunk.fulfilled, (state, action) => {
        if (state.auditRequestId !== action.meta.requestId) return;
        state.auditActions = action.payload?.actions || [];
        state.auditLoading = false;
        state.auditLogs =
          action.payload?.logs ?? action.payload?.audits ?? action.payload?.items ?? [];
        if (action.payload?.pagination) {
          state.auditPagination = action.payload.pagination;
        }
      })
      .addCase(getAuditLogsThunk.rejected, (state, action) => {
        if (state.auditRequestId !== action.meta.requestId) return;
        state.auditLoading = false;
        state.error = action.payload;
      });
  },
});

export const {
  setEmployeeFilters,
  setEmployeePage,
  setAuditActionFilter,
  setAuditFilters,
  setAuditPage,
  clearEmployeeErrors,
  clearCsvState,
  clearAsanaPreview,
} = employeeSlice.actions;

export default employeeSlice.reducer;
