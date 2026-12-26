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
  loading: false, // A sign-in request is in flight. Session checks and logout never set this.
  signInRequestId: null,
  signingOut: false,
  error: null, // Last sign-in failure
  sessionError: null, // Startup session check failure, other than "not signed in"
};

export const signedOutState = { ...initialState, initialized: true };

// A sign-in sent while logout is still in flight would have its new cookie cleared
// by the logout response, so sign-in requests wait for logout to settle.
let pendingLogout = null;

export const googleLoginThunk = createAsyncThunk(
  "auth/googleLogin",
  async (credential, { rejectWithValue }) => {
    try {
      await pendingLogout;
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
      await pendingLogout;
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
      await pendingLogout;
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
      await pendingLogout;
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
    const request = logoutUser();
    pendingLogout = request.catch(() => {});
    try {
      await request;
      return true;
    } catch (err) {
      return rejectWithValue(err.message || "Logout failed.");
    }
  }
);

const signInThunks = [
  googleLoginThunk,
  passwordLoginThunk,
  setPasswordThunk,
  devEmailLoginThunk,
];

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    // Called when a sign-in page mounts, so nothing from an earlier visit is shown.
    resetSignIn: (state) => {
      state.loading = false;
      state.signInRequestId = null;
      state.error = null;
    },
    clearAuthError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    for (const thunk of signInThunks) {
      builder
        .addCase(thunk.pending, (state, action) => {
          state.loading = true;
          state.signInRequestId = action.meta.requestId;
          state.error = null;
          state.sessionError = null;
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.loading = false;
          state.signInRequestId = null;
          state.user = action.payload;
          state.error = null;
        })
        .addCase(thunk.rejected, (state, action) => {
          // An older attempt must not overwrite the state of the current one.
          if (state.signInRequestId !== action.meta.requestId) return;
          state.loading = false;
          state.signInRequestId = null;
          state.error = action.payload;
        });
    }

    builder
      // Fetch Current User (Startup / Refresh)
      .addCase(fetchCurrentUserThunk.fulfilled, (state, action) => {
        state.user = action.payload;
        state.initialized = true;
        state.sessionError = null;
      })
      .addCase(fetchCurrentUserThunk.rejected, (state, action) => {
        if (action.payload?.status === 401) state.user = null;
        state.initialized = true;
        state.sessionError =
          action.payload?.status === 401
            ? null
            : action.payload?.message || null;
      })

      // Logout. The store clears the session as soon as logout starts.
      .addCase(logoutThunk.pending, (state) => {
        state.signingOut = true;
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.signingOut = false;
        state.user = null;
      })
      .addCase(logoutThunk.rejected, (state) => {
        state.signingOut = false;
      });
  },
});

export const { clearAuthError, resetSignIn } = authSlice.actions;
export default authSlice.reducer;
