import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ClipboardCheck,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Target,
  Users,
} from "lucide-react";
import { logoutThunk } from "../features/auth/authSlice";
import EmployeeAvatar from "../shared/components/EmployeeAvatar";
import ActionMenu from "../shared/components/ActionMenu";
import Modal from "../shared/components/Modal";
import Tooltip from "../shared/components/Tooltip";
import { ROLES } from "../shared/constants/roles";

const STORAGE_KEY = "9xero-nav-collapsed";
const roleNames = { [ROLES.SUPERADMIN]: "CEO", [ROLES.ADMIN]: "HR", [ROLES.EMPLOYEE]: "Employee" };

const navigation = (manage) => [
  {
    name: "Workspace",
    items: [
      ["/dashboard", "Dashboard", LayoutDashboard],
      ...(manage ? [["/employees", "People", Users]] : []),
      ["/attendance", "Attendance", CalendarCheck],
    ],
  },
  {
    name: "Performance",
    items: [
      ["/goals/library", "Goal library", BookOpen],
      ...(manage
        ? [["/goals/approvals", "Goal approvals", ClipboardCheck]]
        : [["/goals/my", "My goals", Target], ["/goals/select", "Select goals", ListChecks]]),
      ["/asana-stats", "Task performance", BarChart3],
      ["/wes", "Work efficiency", Gauge],
    ],
  },
  { name: "Administration", items: [["/settings", "Settings", Settings]] },
];

function trail(pathname, groups, manage) {
  for (const group of groups) {
    const item = group.items.find(([url]) => url === pathname);
    if (item) return [{ label: group.name }, { label: item[1] }];
  }
  if (pathname.startsWith("/profile")) return [{ label: "Account" }, { label: "My profile" }];
  if (pathname.startsWith("/employees/")) return [{ label: "People", to: "/employees" }, { label: "Employee details" }];
  if (pathname.startsWith("/goals/plans/")) {
    return [manage ? { label: "Goal approvals", to: "/goals/approvals" } : { label: "My goals", to: "/goals/my" }, { label: "Goal plan" }];
  }
  return [{ label: "Workspace" }];
}

function NavLinks({ groups, collapsed = false, onNavigate }) {
  return groups.map((group) => (
    <div key={group.name} className="nav-group">
      <p className="nav-heading label">{group.name}</p>
      {group.items.map(([url, label, Icon]) => (
        <Tooltip key={url} label={label} enabled={collapsed}>
          <NavLink to={url} aria-label={label} onClick={onNavigate} className="nav-link">
            <Icon aria-hidden="true" />
            <span className="label">{label}</span>
          </NavLink>
        </Tooltip>
      ))}
    </div>
  ));
}

export default function DashboardLayout() {
  const { user, signingOut } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");
  const [mobile, setMobile] = useState(false);
  const manage = [ROLES.ADMIN, ROLES.SUPERADMIN].includes(user?.role);
  const groups = navigation(manage);
  const crumbs = trail(pathname, groups, manage);

  useEffect(() => { setMobile(false); }, [pathname]);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const close = () => { if (media.matches) setMobile(false); };
    media.addEventListener("change", close);
    return () => media.removeEventListener("change", close);
  }, []);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, String(collapsed)); }, [collapsed]);

  const logout = async () => {
    const result = await dispatch(logoutThunk());
    if (logoutThunk.fulfilled.match(result)) navigate("/login", { replace: true });
    else toast.error("The server did not confirm your sign out. Reload this page, then sign out again if you are still signed in.", { autoClose: false });
  };

  return (
    <div className="min-h-screen text-slate-900">
      <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-white focus:p-3">Skip to content</a>

      <aside data-collapsed={collapsed} className="shell-sidebar shell-nav fixed inset-y-0 left-0 z-30 hidden flex-col lg:flex">
        <NavLink to="/dashboard" aria-label="9Xero People home" className="flex h-16 shrink-0 items-center gap-3 px-[18px]">
          <span className="brand-mark" aria-hidden="true">9X</span>
          <span className="brand-name label">9Xero <span>People</span></span>
        </NavLink>
        <nav aria-label="Main navigation" className="flex-1 overflow-x-hidden overflow-y-auto px-3 pt-3 pb-4">
          <NavLinks groups={groups} collapsed={collapsed} />
        </nav>
        <div className="border-t border-white/10 px-3 py-2.5">
          <Tooltip label="Expand sidebar" enabled={collapsed}>
            <button type="button" className="nav-link w-full" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
              <span className="label">Collapse</span>
            </button>
          </Tooltip>
        </div>
      </aside>

      <div className={collapsed ? "lg:pl-[var(--sidebar-w-collapsed)]" : "lg:pl-[var(--sidebar-w)]"}>
        <div className="topbar sticky top-0 z-20 flex h-[var(--header-h)] items-center justify-between gap-2 px-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" className="ui-button ui-button-ghost shrink-0 lg:hidden" aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={mobile} onClick={() => setMobile(true)}>
              <Menu className="h-4 w-4" />
            </button>
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-2 text-sm">
                {crumbs.map((crumb, index) => {
                  const last = index === crumbs.length - 1;
                  return (
                    <li key={crumb.label} className={last ? "min-w-0 truncate font-medium" : "hidden shrink-0 items-center gap-2 text-slate-500 sm:flex"} aria-current={last ? "page" : undefined}>
                      {crumb.to && !last ? <Link to={crumb.to} className="hover:text-slate-900">{crumb.label}</Link> : crumb.label}
                      {!last && <span aria-hidden="true" className="text-slate-300">/</span>}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
          <ActionMenu
            label="Account menu"
            className="ui-button-ghost !px-2"
            header={
              <>
                <p className="text-sm font-semibold">{user?.name}</p>
                <p className="text-xs break-all text-slate-500">{user?.email}</p>
                <p className="mt-0.5 text-xs text-slate-500">{roleNames[user?.role] || "Employee"} access</p>
              </>
            }
            items={[
              { label: "My profile", onClick: () => navigate("/profile/me") },
              { label: "Password & security", onClick: () => navigate("/profile/me?security=1") },
              { label: signingOut ? "Signing out…" : "Sign out", danger: true, disabled: signingOut, onClick: logout },
            ]}
          >
            <EmployeeAvatar name={user?.name} src={user?.picture} size="h-7 w-7" />
            <span className="hidden max-w-40 truncate sm:block">{user?.name}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </ActionMenu>
        </div>
        <main id="workspace-main">
          <div className="workspace-content">
          <Suspense
            fallback={
              <div role="status" aria-label="Loading page">
                <div className="page-header"><div className="h-7 w-44 animate-pulse rounded bg-slate-200" /><div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-slate-200/70" /></div>
                <div className="ui-panel h-64" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
          </div>
        </main>
      </div>

      <Modal drawer isOpen={mobile} onClose={() => setMobile(false)} title="9Xero People" size="sm">
        <nav aria-label="Mobile navigation"><NavLinks groups={groups} onNavigate={() => setMobile(false)} /></nav>
      </Modal>
    </div>
  );
}
