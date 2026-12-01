import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../features/auth/components/ProtectedRoute";
import PublicRoute from "../features/auth/components/PublicRoute";
import LoginPage from "../features/auth/pages/LoginPage";
import SetPasswordPage from "../features/auth/pages/SetPasswordPage";
import UnauthorizedPage from "../features/auth/pages/UnauthorizedPage";
import DashboardLayout from "../layouts/DashboardLayout";
import DashboardPage from "../features/dashboard/pages/DashboardPage";
import EmployeesPage from "../features/employees/pages/EmployeesPage";
import EmployeeProfilePage from "../features/employees/pages/EmployeeProfilePage";
import MyProfilePage from "../features/employees/pages/MyProfilePage";
import GoalLibraryPage from "../features/goals/pages/GoalLibraryPage";
import MyGoalsPage from "../features/goals/pages/MyGoalsPage";
import SelectGoalsPage from "../features/goals/pages/SelectGoalsPage";
import GoalPlanDetailsPage from "../features/goals/pages/GoalPlanDetailsPage";
import GoalApprovalsPage from "../features/goals/pages/GoalApprovalsPage";
import AsanaStatsPage from "../features/asanaStats/pages/AsanaStatsPage";
import WesPage from "../features/wes/pages/WesPage";
import AttendancePage from "../features/attendance/pages/AttendancePage";
import SettingsPage from "../features/settings/pages/SettingsPage";
import { ROLES } from "../shared/constants/roles";

const AppRouter = () => {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
};

export default AppRouter;