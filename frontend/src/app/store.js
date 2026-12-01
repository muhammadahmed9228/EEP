import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import employeeReducer from "../features/employees/employeeSlice";
import goalReducer from "../features/goals/goalSlice";
import asanaStatsReducer from "../features/asanaStats/asanaStatsSlice";
import wesReducer from "../features/wes/wesSlice";
import attendanceReducer from "../features/attendance/attendanceSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    employees: employeeReducer,
    goals: goalReducer,
    asanaStats: asanaStatsReducer,
    wes: wesReducer,
    attendance: attendanceReducer,
  },
});

export default store;