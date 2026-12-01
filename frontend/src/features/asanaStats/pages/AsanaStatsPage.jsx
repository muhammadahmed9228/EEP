
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import {
  RefreshCw,
  AlertCircle,
  Calendar,
} from "lucide-react";

import { ROLES } from "../../../shared/constants/roles";
import { fetchEmployees } from "../../employees/services/employeeService";

import useAsanaStats from "../hooks/useAsanaStats";

import AsanaSummaryCards from "../components/AsanaSummaryCards";
import AsanaTaskFilters from "../components/AsanaTaskFilters";
import AsanaTaskTable from "../components/AsanaTaskTable";
import AsanaUnlinkedNotice from "../components/AsanaUnlinkedNotice";
import AsanaUserExplorer from "../components/AsanaUserExplorer";

import Loader from "../../../shared/components/Loader";

const AsanaStatsPage = () => {
  const { user } = useSelector((state) => state.auth);

  const canSelectEmployee =
    user?.role === ROLES.SUPERADMIN ||
    user?.role === ROLES.ADMIN;

  const [activeTab, setActiveTab] = useState("employees");

  const {
    month,
    selectedEmployeeId,
    employee,
    source,
    calculatedAt,
    summary,
    tasks,
    filteredTasks,
    taskStatusFilter,
    loading,
    error,
    errorStatus,
    isAsanaUnlinked,
    loadStats,
    changeMonth,
    changeEmployee,
    changeTaskStatusFilter,
  } = useAsanaStats({
    autoFetch: activeTab === "employees",
  });

  const [employeesList, setEmployeesList] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);

  // Load employee directory for HR/CEO
  useEffect(() => {
    if (!canSelectEmployee) return;

    let active = true;

    const loadDirectory = async () => {
      setEmployeesLoading(true);

      try {
        const res = await fetchEmployees({
          page: 1,
          limit: 100,
        });

        if (active) {
          setEmployeesList(res.data?.employees ?? []);
        }
      } catch {
        if (active) {
          setEmployeesList([]);
        }
      } finally {
        if (active) {
          setEmployeesLoading(false);
        }
      }
    };

    loadDirectory();

    return () => {
      active = false;
    };
  }, [canSelectEmployee]);

  // Employees must always view their own statistics
  useEffect(() => {
    if (!canSelectEmployee && selectedEmployeeId !== "me") {
      changeEmployee("me");
    }
  }, [
    canSelectEmployee,
    selectedEmployeeId,
    changeEmployee,
  ]);

  // Restrict Explorer tab to HR/CEO
  useEffect(() => {
    if (!canSelectEmployee && activeTab !== "employees") {
      setActiveTab("employees");
    }
  }, [canSelectEmployee, activeTab]);

  const handleRefresh = () => {
    loadStats({
      employeeId: selectedEmployeeId,
      month,
    });
  };

  const selectedEmployeeMeta =
    selectedEmployeeId !== "me"
      ? employeesList.find(
          (emp) =>
            String(emp.id || emp._id) ===
            String(selectedEmployeeId)
        )
      : null;

  const targetEmployeeName =
    employee?.name ||
    selectedEmployeeMeta?.name ||
    (selectedEmployeeId === "me" ? user?.name : null);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Asana Task Statistics
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            {canSelectEmployee
              ? "Monitor employee task performance and inspect Asana workspace members."
              : "View your monthly Asana task completion, timeliness, and pending deadlines."}
          </p>
        </div>

        {activeTab === "employees" && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex cursor-pointer items-center justify-center gap-2 self-start rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                loading ? "animate-spin" : ""
              }`}
            />

            <span>
              {loading ? "Refreshing..." : "Refresh"}
            </span>
          </button>
        )}
      </div>

      {/* HR/CEO tabs */}
      {canSelectEmployee && (
        <div
          role="group"
          aria-label="Asana statistics views"
          className="flex gap-2 border-b border-slate-200"
        >
          <button
            type="button"
            onClick={() => setActiveTab("employees")}
            aria-pressed={activeTab === "employees"}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "employees"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Employee Statistics
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("explorer")}
            aria-pressed={activeTab === "explorer"}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "explorer"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Asana User Explorer
          </button>
        </div>
      )}

      {/* Explorer view */}
      {activeTab === "explorer" && canSelectEmployee ? (
        <AsanaUserExplorer
          month={month}
          onMonthChange={changeMonth}
        />
      ) : (
        /* Existing Employee Statistics view */
        <div className="space-y-6">
          {/* Month & Employee Controls */}
          <div className="flex flex-col flex-wrap items-stretch gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end">
            <div>
              <label
                htmlFor="asana-stats-month"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Reporting Month
              </label>

              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="asana-stats-month"
                  type="month"
                  value={month}
                  onChange={(e) => changeMonth(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            {canSelectEmployee && (
              <div className="min-w-[240px] max-w-sm flex-1">
                <label
                  htmlFor="asana-stats-employee"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Employee
                </label>

                <select
                  id="asana-stats-employee"
                  value={selectedEmployeeId}
                  onChange={(e) =>
                    changeEmployee(e.target.value)
                  }
                  disabled={employeesLoading}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="me">
                    My Statistics ({user?.name || "Me"})
                  </option>

                  {employeesList.map((emp) => {
                    const empId = emp.id || emp._id;

                    return (
                      <option key={empId} value={empId}>
                        {emp.name}
                        {emp.employeeId
                          ? ` (${emp.employeeId})`
                          : ""}
                        {emp.department
                          ? ` — ${emp.department}`
                          : ""}
                      </option>
                    );
                  })}

                  {selectedEmployeeId !== "me" &&
                    !employeesList.some(
                      (emp) =>
                        String(emp.id || emp._id) ===
                        String(selectedEmployeeId)
                    ) && (
                      <option value={selectedEmployeeId}>
                        Selected Employee
                      </option>
                    )}
                </select>
              </div>
            )}
          </div>

          {/* Employee & Sync Metadata */}
          {employee && !isAsanaUnlinked && !loading && (
            <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center">
              <div>
                <span className="font-semibold text-slate-900">
                  {employee.name}
                </span>

                {employee.email
                  ? ` · ${employee.email}`
                  : ""}

                {employee.employeeId
                  ? ` · ${employee.employeeId}`
                  : ""}

                {employee.department
                  ? ` · ${employee.department}`
                  : ""}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-slate-500">
                {source && (
                  <span>
                    Source:{" "}
                    <strong className="text-slate-700">
                      {source}
                    </strong>
                  </span>
                )}

                {calculatedAt && (
                  <span>
                    Updated:{" "}
                    <strong className="text-slate-700">
                      {new Date(
                        calculatedAt
                      ).toLocaleString()}
                    </strong>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Employee statistics states */}
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10">
              <Loader label="Fetching Asana task statistics..." />
            </div>
          ) : isAsanaUnlinked ? (
            <AsanaUnlinkedNotice
              message={error}
              employeeName={targetEmployeeName}
              canManage={canSelectEmployee}
            />
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col justify-between gap-4 rounded-xl border border-red-200 bg-white p-6 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

                <div>
                  <p className="text-sm font-semibold text-red-800">
                    {errorStatus
                      ? `Error ${errorStatus}`
                      : "Unable to load stats"}
                  </p>

                  <p className="mt-0.5 text-sm text-red-700">
                    {error}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRefresh}
                className="shrink-0 cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Retry
              </button>
            </div>
          ) : !summary ? (
            <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No Asana statistics available for {month}
              </p>

              <p className="text-xs text-slate-500">
                Select another reporting month or click Refresh.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <AsanaSummaryCards summary={summary} />

              <AsanaTaskFilters
                statusFilter={taskStatusFilter}
                onStatusChange={changeTaskStatusFilter}
                totalCount={tasks.length}
                filteredCount={filteredTasks.length}
              />

              <AsanaTaskTable tasks={filteredTasks} />

              <p className="text-xs text-slate-500">
                Statistics reflect tasks due in {month},
                excluding tasks without deadlines. These are
                live Asana metrics, not finalized WES scores.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AsanaStatsPage;
