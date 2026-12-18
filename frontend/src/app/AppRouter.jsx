import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../features/auth/components/ProtectedRoute";
import PublicRoute from "../features/auth/components/PublicRoute";
const LoginPage = lazy(() => import("../features/auth/pages/LoginPage"));
const SetPasswordPage = lazy(() => import("../features/auth/pages/SetPasswordPage"));
const UnauthorizedPage = lazy(() => import("../features/auth/pages/UnauthorizedPage"));
import DashboardLayout from "../layouts/DashboardLayout";
const DashboardPage = lazy(() => import("../features/dashboard/pages/DashboardPage"));
const EmployeesPage = lazy(() => import("../features/employees/pages/EmployeesPage"));
const EmployeeProfilePage = lazy(() => import("../features/employees/pages/EmployeeProfilePage"));
const MyProfilePage = lazy(() => import("../features/employees/pages/MyProfilePage"));
const GoalLibraryPage = lazy(() => import("../features/goals/pages/GoalLibraryPage"));
const MyGoalsPage = lazy(() => import("../features/goals/pages/MyGoalsPage"));
const SelectGoalsPage = lazy(() => import("../features/goals/pages/SelectGoalsPage"));
const GoalPlanDetailsPage = lazy(() => import("../features/goals/pages/GoalPlanDetailsPage"));
const GoalApprovalsPage = lazy(() => import("../features/goals/pages/GoalApprovalsPage"));
const AsanaStatsPage = lazy(() => import("../features/asanaStats/pages/AsanaStatsPage"));
const WesPage = lazy(() => import("../features/wes/pages/WesPage"));
const AttendancePage = lazy(() => import("../features/attendance/pages/AttendancePage"));
const SettingsPage = lazy(() => import("../features/settings/pages/SettingsPage"));
import { ROLES } from "../shared/constants/roles";

const AppRouter = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="px-6 py-8 text-sm text-slate-500" role="status">Loading page...</div>}>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/set-password" element={<SetPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile/me" element={<MyProfilePage />} />

            {/* All Authenticated Users */}
            <Route path="/goals/library" element={<GoalLibraryPage />} />
            <Route path="/goals/plans/:id" element={<GoalPlanDetailsPage />} />
            <Route path="/asana-stats" element={<AsanaStatsPage />} />
            <Route path="/wes" element={<WesPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/settings" element={<SettingsPage />} />

            {/* Employee Only */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]} />}>
              <Route path="/goals/my" element={<MyGoalsPage />} />
              <Route path="/goals/select" element={<SelectGoalsPage />} />
            </Route>

            {/* HR / CEO Only */}
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[ROLES.SUPERADMIN, ROLES.ADMIN]}
                />
              }
            >
              <Route path="/employees" element={<EmployeesPage />} />
              <Route path="/employees/:id" element={<EmployeeProfilePage />} />
              <Route path="/goals/approvals" element={<GoalApprovalsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default AppRouter;