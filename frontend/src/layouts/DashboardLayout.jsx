import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  LayoutDashboard,
  Users,
  UserCircle,
  BookOpen,
  Target,
  ListChecks,
  ClipboardCheck,
  BarChart3,
  Gauge,
  CalendarCheck,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { logoutThunk } from "../features/auth/authSlice";
import EmployeeAvatar from "../shared/components/EmployeeAvatar";
import { ROLES } from "../shared/constants/roles";

const DashboardLayout = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, loading } = useSelector((state) => state.auth);

  const isAdminOrSuperadmin =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;
  const isEmployee = user?.role === ROLES.EMPLOYEE;

  const handleLogout = async () => {
    const result = await dispatch(logoutThunk());

    if (logoutThunk.fulfilled.match(result)) {
      toast.success("Logged out successfully.");
      navigate("/login", { replace: true });
    } else if (logoutThunk.rejected.match(result)) {
      toast.error(result.payload || "Logout failed. Please try again.");
    }
  };

  const navItems = [
    {
      to: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
    },
    ...(isAdminOrSuperadmin
      ? [
          {
            to: "/employees",
            label: "Employees",
            icon: Users,
          },
        ]
      : []),
    {
      to: "/goals/library",
      label: "Goal Library",
      icon: BookOpen,
    },
    ...(isEmployee
      ? [
          {
            to: "/goals/my",
            label: "My Goals",
            icon: Target,
          },
          {
            to: "/goals/select",
            label: "Select Goals",
            icon: ListChecks,
          },
        ]
      : []),
    ...(isAdminOrSuperadmin
      ? [
          {
            to: "/goals/approvals",
            label: "Goal Approvals",
            icon: ClipboardCheck,
          },
        ]
      : []),
    {
      to: "/asana-stats",
      label: "Asana Stats",
      icon: BarChart3,
    },
    {
      to: "/wes",
      label: "WES",
      icon: Gauge,
    },
    {
      to: "/attendance",
      label: "Attendance",
      icon: CalendarCheck,
    },
    {
      to: "/profile/me",
      label: "My Profile",
      icon: UserCircle,
    },
    {
      to: "/settings",
      label: "Settings",
      icon: Settings,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200">
            <span className="text-lg font-bold tracking-tight text-slate-900">
              9Xero People
            </span>
            <button type="button" className="rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label={mobileOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileOpen} aria-controls="portal-navigation" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X className="h-5 w-5"/> : <Menu className="h-5 w-5"/>}</button>
          </div>

          <nav id="portal-navigation" className={`${mobileOpen ? "block" : "hidden"} p-4 space-y-1 md:block`} aria-label="Main Navigation">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* User Info & Logout */}
        <div className={`${mobileOpen ? "block" : "hidden"} p-4 border-t border-slate-200 space-y-3 md:block`}>
          {user && (
            <div className="flex items-center gap-3">
              <EmployeeAvatar name={user.name} src={user.picture} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {user.name}
                </p>
                <p className="text-xs text-slate-500 capitalize truncate">
                  {user.role}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{loading ? "Signing out..." : "Logout"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;