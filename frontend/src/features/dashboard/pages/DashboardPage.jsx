import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import {
  Target,
  Gauge,
  CalendarCheck,
  CheckSquare,
  Calendar,
  RefreshCw,
  Search,
  UserCheck,
  Clock,
} from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import { fetchEmployees } from "../../employees/services/employeeService";
import useDashboardData from "../hooks/useDashboardData";
import DashboardStatCard from "../components/DashboardStatCard";
import DashboardSection from "../components/DashboardSection";

const DashboardPage = () => {
  const { user } = useSelector((state) => state.auth);
  const isAdminOrSuperadmin =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;

  const {
    month,
    selectedEmployeeId,
    selectedEmployee,
    lastRefreshedAt,
    goals,
    wes,
    asana,
    attendance,
    changeMonth,
    selectEmployee,
    refreshDashboard,
  } = useDashboardData({ user });

  // HR/CEO Employee Search & Directory
  const [searchQuery, setSearchQuery] = useState("");
  const [employeesList, setEmployeesList] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);

  useEffect(() => {
    if (!isAdminOrSuperadmin) return;

    let active = true;
    const loadEmployeeOptions = async () => {
      setEmployeesLoading(true);
      try {
        const res = await fetchEmployees({
          search: searchQuery.trim() || undefined,
          role: ROLES.EMPLOYEE,
          status: "active",
          page: 1,
          limit: 50,
        });
        const items =
          res?.data?.employees ??
          res?.data?.items ??
          (Array.isArray(res?.data) ? res.data : []);
        if (active) {
          setEmployeesList(items);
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

    const timer = setTimeout(loadEmployeeOptions, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isAdminOrSuperadmin, searchQuery]);

  const activeProfile = useMemo(() => {
    if (!isAdminOrSuperadmin) return user;
    if (selectedEmployeeId === "me") return user;
    return selectedEmployee;
  }, [isAdminOrSuperadmin, selectedEmployeeId, user, selectedEmployee]);

  const requiresEmployeeSelection =
    isAdminOrSuperadmin && !selectedEmployeeId;

  // Derived Goals values
  const approvedPlan = goals.data?.plan || null;
  const approvedGoalItems = approvedPlan?.goals || [];
  const weightedGoalProgress = goals.data?.weightedProgressPct;
  const goalsStatValue =
    typeof weightedGoalProgress === "number" ? `${weightedGoalProgress}%` : "N/A";
  const goalsStatSubtitle = approvedPlan
    ? `${approvedGoalItems.length} approved monthly goal${
        approvedGoalItems.length === 1 ? "" : "s"
      } (${month})`
    : `No approved monthly plan for ${month}`;

  // Derived WES values
  const wesPayload = wes.data || null;
  const isWesMissing =
    !wesPayload ||
    wesPayload.status === "unavailable" ||
    wesPayload.score === null ||
    wesPayload.score === undefined;
  const wesStatValue = isWesMissing ? "N/A" : `${wesPayload.score}%`;
  const wesWeights = wesPayload?.weights || { asana: 50, goals: 50 };
  const wesStatSubtitle = isWesMissing
    ? wesPayload?.reason || "Provisional WES unavailable for selected month"
    : `Provisional (${wesWeights.asana ?? 50}% Asana + ${
        wesWeights.goals ?? 50
      }% Goals)`;

  // Derived Attendance values
  const attendanceSummary = attendance.data?.summary || null;
  const presentDays = attendanceSummary?.presentDays ?? 0;
  const lateDays = attendanceSummary?.lateDays ?? 0;
  const onTimeDays = attendanceSummary?.onTimeDays ?? 0;
  const totalHours = attendanceSummary?.totalHours ?? 0;
  const attendanceStatValue = attendanceSummary ? `${presentDays}d` : "N/A";
  const attendanceStatSubtitle = attendanceSummary
    ? `${lateDays} late · ${totalHours} hrs logged`
    : "No attendance summary available";

  // Derived Asana values
  const asanaPayload = asana.data || null;
  const asanaSummary = asanaPayload?.summary || asanaPayload || null;
  const asanaOnTimePct =
    typeof asanaSummary?.onTimePct === "number"
      ? asanaSummary.onTimePct
      : typeof asanaPayload?.onTimePct === "number"
        ? asanaPayload.onTimePct
        : null;
  const asanaStatValue =
    asanaOnTimePct !== null ? `${asanaOnTimePct}%` : "N/A";
  const asanaStatSubtitle = asanaSummary
    ? `${asanaSummary.onTime ?? 0}/${asanaSummary.total ?? 0} tasks on time`
    : "No Asana stats for selected month";

  // WES contribution preview
  const asanaScoreVal =
    typeof wesPayload?.asanaScore === "number" ? wesPayload.asanaScore : null;
  const goalScoreVal =
    typeof wesPayload?.goalScore === "number" ? wesPayload.goalScore : null;
  const asanaShare =
    asanaScoreVal !== null
      ? Number(((asanaScoreVal * (wesWeights.asana ?? 50)) / 100).toFixed(1))
      : null;
  const goalShare =
    goalScoreVal !== null
      ? Number(((goalScoreVal * (wesWeights.goals ?? 50)) / 100).toFixed(1))
      : null;

  const isAnyLoading =
    goals.loading || wes.loading || asana.loading || attendance.loading;

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Performance Dashboard
            </h1>
            <p className="text-sm text-slate-600">
              Welcome,{" "}
              <span className="font-semibold text-slate-900">
                {user?.name || "Team Member"}
              </span>{" "}
              — consolidated monthly overview across Goals, WES, Asana, and
              Attendance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
            {lastRefreshedAt && (
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg">
                <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>
                  Updated:{" "}
                  <strong className="font-medium text-slate-700">
                    {new Date(lastRefreshedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </strong>
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={refreshDashboard}
              disabled={isAnyLoading || requiresEmployeeSelection}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isAnyLoading ? "animate-spin" : ""}`}
              />
              <span>{isAnyLoading ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>

        {/* Active Subject Strip & Controls */}
        <div className="pt-4 border-t border-slate-200 flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          {/* Employee Name, Role, Department */}
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold shrink-0">
              {activeProfile?.name
                ? activeProfile.name.charAt(0).toUpperCase()
                : "?"}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900">
                  {activeProfile?.name ||
                    (isAdminOrSuperadmin
                      ? "No Employee Selected"
                      : "Employee")}
                </span>
                {activeProfile?.role && (
                  <span className="inline-flex items-center rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-[11px] font-medium capitalize">
                    {activeProfile.role}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {activeProfile?.department
                  ? `Department: ${activeProfile.department}`
                  : isAdminOrSuperadmin
                    ? "Search and select an employee to view their metrics"
                    : "Department info not assigned"}
              </p>
            </div>
          </div>

          {/* Month & HR/CEO Employee Search/Select */}
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-end gap-3">
            <div>
              <label
                htmlFor="dashboard-month"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Reporting Month
              </label>
              <div className="relative">
                <Calendar className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
                <input
                  id="dashboard-month"
                  type="month"
                  value={month}
                  onChange={(e) => changeMonth(e.target.value)}
                  className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            {isAdminOrSuperadmin && (
              <>
                <div className="min-w-[200px]">
                  <label
                    htmlFor="dashboard-employee-search"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Search Employee
                  </label>
                  <div className="relative">
                    <Search className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
                    <input
                      id="dashboard-employee-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Name or ID..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                <div className="min-w-[230px]">
                  <label
                    htmlFor="dashboard-employee-select"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Select Employee
                  </label>
                  <select
                    id="dashboard-employee-select"
                    value={selectedEmployeeId}
                    disabled={employeesLoading}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      if (!nextId) {
                        selectEmployee("", null);
                        return;
                      }
                      if (nextId === "me") {
                        selectEmployee("me", user);
                        return;
                      }
                      const found = employeesList.find(
                        (item) => String(item.id || item._id) === nextId
                      );
                      selectEmployee(nextId, found || null);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="">-- Choose an employee --</option>
                    <option value="me">My Own ({user?.name || "Me"})</option>
                    {employeesList.map((emp) => {
                      const empId = String(emp.id || emp._id);
                      return (
                        <option key={empId} value={empId}>
                          {emp.name}
                          {emp.department ? ` (${emp.department})` : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* HR/CEO Selection Prompt */}
      {requiresEmployeeSelection ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2 shadow-sm">
          <div className="mx-auto h-11 w-11 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center">
            <UserCheck className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Select an Employee to View Dashboard
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Use the search and employee selector above to load monthly Goals,
            provisional WES, Asana statistics, and Attendance metrics.
          </p>
        </div>
      ) : (
        <>
          {/* Main 4 Statistic Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <DashboardStatCard
              title="Monthly Goal Progress"
              value={goalsStatValue}
              subtitle={goalsStatSubtitle}
              icon={Target}
              accentClass="bg-emerald-50 text-emerald-700"
              loading={goals.loading}
              error={goals.error}
            />

            <DashboardStatCard
              title="Work Efficiency Score"
              value={wesStatValue}
              subtitle={wesStatSubtitle}
              icon={Gauge}
              accentClass="bg-indigo-50 text-indigo-700"
              loading={wes.loading}
              error={wes.error}
            />

            <DashboardStatCard
              title="Attendance"
              value={attendanceStatValue}
              subtitle={attendanceStatSubtitle}
              icon={CalendarCheck}
              accentClass="bg-sky-50 text-sky-700"
              loading={attendance.loading}
              error={attendance.error}
            />

            <DashboardStatCard
              title="Asana Performance"
              value={asanaStatValue}
              subtitle={asanaStatSubtitle}
              icon={CheckSquare}
              accentClass="bg-amber-50 text-amber-700"
              loading={asana.loading}
              error={asana.error}
            />
          </div>

          {/* Detailed Dashboard Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Monthly Goals Overview */}
            <DashboardSection
              title="Monthly Goals Overview"
              description={`Approved monthly plan for ${month}`}
              actionLabel={isAdminOrSuperadmin ? "Goal Approvals" : "My Goals"}
              actionTo={isAdminOrSuperadmin ? "/goals/approvals" : "/goals/my"}
              loading={goals.loading}
              error={goals.error}
              isEmpty={!approvedPlan || approvedGoalItems.length === 0}
              emptyMessage={`No approved monthly goal plan found for ${month}.`}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-slate-100">
                  <span className="font-semibold text-slate-800">
                    {approvedPlan?.title || `Monthly Plan (${month})`}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 font-medium capitalize">
                    {approvedPlan?.status || "approved"}
                  </span>
                </div>

                <ul className="space-y-3">
                  {approvedGoalItems.map((goal, index) => {
                    const pct = Math.min(
                      100,
                      Math.max(0, Number(goal.progressPct ?? goal.progress ?? 0))
                    );
                    const weight = Number(goal.weight) || 0;
                    return (
                      <li
                        key={goal.id || goal._id || goal.templateId || index}
                        className="rounded-lg border border-slate-200/90 bg-slate-50/50 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">
                            {goal.title || "Untitled Goal"}
                          </span>
                          <span className="text-slate-600 font-medium shrink-0">
                            Weight: {weight}% · {pct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </DashboardSection>

            {/* 2. Asana Task Overview */}
            <DashboardSection
              title="Asana Task Overview"
              description={`Task delivery metrics for ${month}`}
              actionLabel="Asana Statistics"
              actionTo="/asana-stats"
              loading={asana.loading}
              error={asana.error}
              isEmpty={!asanaSummary}
              emptyMessage={`No Asana task statistics available for ${month}.`}
            >
              {asanaSummary && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <span className="block text-[11px] font-medium text-slate-500">
                      Total Tasks
                    </span>
                    <span className="block text-lg font-bold text-slate-900 mt-0.5">
                      {asanaSummary.total ?? 0}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-emerald-50/60 p-3">
                    <span className="block text-[11px] font-medium text-emerald-700">
                      Completed
                    </span>
                    <span className="block text-lg font-bold text-emerald-800 mt-0.5">
                      {asanaSummary.completed ?? 0}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-sky-50/60 p-3">
                    <span className="block text-[11px] font-medium text-sky-700">
                      On-Time
                    </span>
                    <span className="block text-lg font-bold text-sky-800 mt-0.5">
                      {asanaSummary.onTime ?? 0}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-amber-50/60 p-3">
                    <span className="block text-[11px] font-medium text-amber-800">
                      Delayed
                    </span>
                    <span className="block text-lg font-bold text-amber-900 mt-0.5">
                      {asanaSummary.delayed ?? 0}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <span className="block text-[11px] font-medium text-slate-600">
                      Pending
                    </span>
                    <span className="block text-lg font-bold text-slate-900 mt-0.5">
                      {asanaSummary.pending ?? 0}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-red-50/60 p-3">
                    <span className="block text-[11px] font-medium text-red-700">
                      Overdue
                    </span>
                    <span className="block text-lg font-bold text-red-800 mt-0.5">
                      {asanaSummary.overdue ?? 0}
                    </span>
                  </div>
                </div>
              )}
            </DashboardSection>

            {/* 3. Attendance Overview */}
            <DashboardSection
              title="Attendance Overview"
              description={`Recorded attendance summary for ${month}`}
              actionLabel="Attendance"
              actionTo="/attendance"
              loading={attendance.loading}
              error={attendance.error}
              isEmpty={!attendanceSummary}
              emptyMessage={`No attendance summary available for ${month}. Unrecorded dates are not counted as absences.`}
            >
              {attendanceSummary && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <span className="block text-[11px] font-medium text-slate-500">
                        Present Days
                      </span>
                      <span className="block text-lg font-bold text-slate-900 mt-0.5">
                        {presentDays}
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-amber-50/60 p-3">
                      <span className="block text-[11px] font-medium text-amber-800">
                        Late Days
                      </span>
                      <span className="block text-lg font-bold text-amber-900 mt-0.5">
                        {lateDays}
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-emerald-50/60 p-3">
                      <span className="block text-[11px] font-medium text-emerald-700">
                        On-Time Days
                      </span>
                      <span className="block text-lg font-bold text-emerald-800 mt-0.5">
                        {onTimeDays}
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-sky-50/60 p-3">
                      <span className="block text-[11px] font-medium text-sky-700">
                        Working Hours
                      </span>
                      <span className="block text-lg font-bold text-sky-800 mt-0.5">
                        {totalHours}h
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Values reflect backend attendance records; missing dates
                    are not shown as absences.
                  </p>
                </div>
              )}
            </DashboardSection>

            {/* 4. WES Breakdown */}
            <DashboardSection
              title="WES Breakdown"
              description="Provisional efficiency split (50% Asana + 50% Monthly Goals)"
              actionLabel="WES Details"
              actionTo="/wes"
              loading={wes.loading}
              error={wes.error}
              isEmpty={isWesMissing}
              emptyMessage={
                wesPayload?.reason ||
                `Provisional WES score is N/A for ${month}.`
              }
            >
              {!isWesMissing && wesPayload && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-lg bg-slate-900 text-white px-4 py-3">
                    <div>
                      <span className="block text-[11px] text-slate-300">
                        Combined Provisional WES
                      </span>
                      <span className="text-xs text-slate-400">
                        Not a finalized performance score
                      </span>
                    </div>
                    <span className="text-2xl font-bold">
                      {wesPayload.score}%
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-slate-200 p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">
                          Asana Performance ({wesWeights.asana ?? 50}%)
                        </span>
                        <span className="font-bold text-sky-700">
                          {asanaShare !== null ? `+${asanaShare}%` : "N/A"}
                        </span>
                      </div>
                      <p className="text-slate-500">
                        Raw Asana Score:{" "}
                        {asanaScoreVal !== null ? `${asanaScoreVal}%` : "N/A"}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">
                          Monthly Goals ({wesWeights.goals ?? 50}%)
                        </span>
                        <span className="font-bold text-emerald-700">
                          {goalShare !== null ? `+${goalShare}%` : "N/A"}
                        </span>
                      </div>
                      <p className="text-slate-500">
                        Raw Goal Score:{" "}
                        {goalScoreVal !== null ? `${goalScoreVal}%` : "N/A"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </DashboardSection>
          </div>
        </>
      )}
    </div>
  );
};

export default DashboardPage;