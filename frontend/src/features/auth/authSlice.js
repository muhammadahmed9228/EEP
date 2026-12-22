import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import {
  loginWithGoogle,
  loginWithPassword,
  setPasswordWithToken,
  loginWithDevEmail,
  getCurrentUser,
  logoutUser,
} from "./services/authService";

const initialState = {
  user: null,
  initialized: false,
  loading: false,
  error: null,
};

export const googleLoginThunk = createAsyncThunk(
  "auth/googleLogin",
  async (credential, { rejectWithValue }) => {
    try {
      const response = await loginWithGoogle(credential);
      return response.data.user;
    } catch (err) {
      return rejectWithValue(err.message || "Google sign-in failed.");
    }
  }
);

export const passwordLoginThunk = createAsyncThunk(
  "auth/passwordLogin",
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const response = await loginWithPassword(email, password);
      return response.data.user;
    } catch (err) {
      return rejectWithValue(err.message || "Email or password is invalid.");
    }
  }
);

export const setPasswordThunk = createAsyncThunk(
  "auth/setPassword",
  async ({ token, password }, { rejectWithValue }) => {
    try {
      const response = await setPasswordWithToken(token, password);
      return response.data.user;
    } catch (err) {
      return rejectWithValue(
        err.message || "Failed to set password. Link may be expired."
      );
    }
  }
);

export const devEmailLoginThunk = createAsyncThunk(
  "auth/devEmailLogin",
  async ({ email, secret }, { rejectWithValue }) => {
    try {
      const response = await loginWithDevEmail(email, secret);
      return response.data.user;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || "Development login failed.");
    }
  }
);

export const fetchCurrentUserThunk = createAsyncThunk(
  "auth/fetchCurrentUser",
  async (_, { rejectWithValue }) => {
    try {
      const response = await getCurrentUser();
      return response.data.user;
    } catch (err) {
      return rejectWithValue({
        status: err.status ?? null,
        message: err.message || "Session check failed.",
      });
    }
  }
);

export const logoutThunk = createAsyncThunk(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      await logoutUser();
      return true;
    } catch (err) {
      return rejectWithValue(err.message || "Logout failed.");
    }
  }
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    clearAuthError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Google Login
      .addCase(googleLoginThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(googleLoginThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(googleLoginThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Email + Password Login
      .addCase(passwordLoginThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(passwordLoginThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(passwordLoginThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Set Password via Invite Token
      .addCase(setPasswordThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(setPasswordThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(setPasswordThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(devEmailLoginThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(devEmailLoginThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(devEmailLoginThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Fetch Current User (Startup / Refresh)
      .addCase(fetchCurrentUserThunk.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCurrentUserThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.initialized = true;
        state.error = null;
      })
      .addCase(fetchCurrentUserThunk.rejected, (state, action) => {
        state.loading = false;
        if (action.payload?.status === 401) state.user = null;
        state.initialized = true;
        state.error =
          action.payload?.status === 401
            ? null
            : action.payload?.message || null;
      })

      // Logout
      .addCase(logoutThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.loading = false;
        state.user = null;
        state.error = null;
      })
      .addCase(logoutThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearAuthError } = authSlice.actions;
export default authSlice.reducer;
