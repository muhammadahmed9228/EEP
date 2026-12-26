import { onSessionInvalidated, resetSession } from '../shared/services/api';
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import authReducer, { signedOutState } from "../features/auth/authSlice";
import employeeReducer from "../features/employees/employeeSlice";
import goalReducer from "../features/goals/goalSlice";
import asanaStatsReducer from "../features/asanaStats/asanaStatsSlice";
import wesReducer from "../features/wes/wesSlice";
import attendanceReducer from "../features/attendance/attendanceSlice";

const appReducer = combineReducers({
    auth: authReducer,
    employees: employeeReducer,
    goals: goalReducer,
    asanaStats: asanaStatsReducer,
    wes: wesReducer,
    attendance: attendanceReducer,
});
const pendingEpochs = new Map();
let epoch = 0;
export const store = configureStore({
  reducer(state, action) {
    if (action.meta?.requestId) {
      if (action.type.endsWith('/pending')) pendingEpochs.set(action.meta.requestId, epoch);
      else if (/\/(fulfilled|rejected)$/.test(action.type)) {
        const started = pendingEpochs.get(action.meta.requestId); pendingEpochs.delete(action.meta.requestId);
        if (started !== undefined && started !== epoch) return state;
      }
    }
    if (action.type === 'auth/sessionInvalidated' || action.type === 'auth/logout/pending') {
      epoch++; resetSession(action.type === 'auth/logout/pending');
      // The logout request belongs to the new epoch. Stamped with the old one, its own
      // result would be dropped as stale and its pending state would never settle.
      if (action.meta?.requestId) pendingEpochs.set(action.meta.requestId, epoch);
      return appReducer({auth:signedOutState}, action);
    }
    const nextUser = action.payload;
    const authSuccess = /^auth\/(googleLogin|passwordLogin|devEmailLogin|setPassword|fetchCurrentUser)\/fulfilled$/.test(action.type);
    const changedIdentity = authSuccess && (String(nextUser?.id || nextUser?._id) !== String(state?.auth?.user?.id || state?.auth?.user?._id) || nextUser?.role !== state?.auth?.user?.role);
    if (changedIdentity) epoch++;
    if (action.type === 'auth/logout/fulfilled' || changedIdentity || (action.type === 'auth/fetchCurrentUser/rejected' && action.payload?.status === 401)) state = { auth: state?.auth };
    return appReducer(state, action);
  },
});

onSessionInvalidated(() => store.dispatch({ type: 'auth/sessionInvalidated' }));
export default store;