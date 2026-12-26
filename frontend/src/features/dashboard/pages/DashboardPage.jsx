import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RefreshCw } from "lucide-react";
import { fetchEmployees } from "../../employees/services/employeeService";
import { setSelectedEmployeeId, setSelectedMonth } from "../../asanaStats/asanaStatsSlice";
import { setWesMonth, setWesEmployeeId } from "../../wes/wesSlice";
import { setAttendanceMonth, setAttendanceEmployeeId } from "../../attendance/attendanceSlice";
import { formatTime } from "../../attendance/components/formatAttendance";
import Disclosure from "../../../shared/components/Disclosure";
import { Button, Notice, PageHeader } from "../../../shared/components/DesignSystem";
import useDashboardData from "../hooks/useDashboardData";
import CompanyToday from "../components/CompanyToday";
import NextActions from "../components/NextActions";
import PerformanceRow from "../components/PerformanceRow";
import ReviewQueue from "../components/ReviewQueue";

const plural = (count, one, many = one + "s") => `${count} ${count === 1 ? one : many}`;

export default function DashboardPage() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const manage = ["admin", "superadmin"].includes(user?.role);
  const { month, selectedEmployeeId, selectedEmployee, lastRefreshedAt, goals, wes, asana, attendance, changeMonth, selectEmployee, refreshDashboard } = useDashboardData({ user });
  const [directory, setDirectory] = useState([]);
  const [directoryError, setDirectoryError] = useState("");
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!manage) return;
    let active = true;
    const load = async () => {
      setDirectoryLoading(true); setDirectoryError("");
      try {
        const items = [];
        let page = 1, pages = 1;
        do {
          const res = await fetchEmployees({ status: "active", page, limit: 100 });
          items.push(...(res.data?.employees || []));
          pages = res.data?.pagination?.totalPages || 1; page++;
        } while (active && page <= pages);
        if (active) setDirectory(items);
      } catch (err) {
        if (active) setDirectoryError(err.message || "Employee list could not load. Reload the page to retry.");
      } finally { if (active) setDirectoryLoading(false); }
    };
    load();
    return () => { active = false; };
  }, [manage]);

  const profile = selectedEmployeeId === "me" ? user : selectedEmployee;
  const self = !manage || selectedEmployeeId === "me" || String(selectedEmployeeId) === String(user?.id || user?._id);
  const loading = [goals, wes, asana, attendance].some((s) => s.loading);
  const sources = [["Goals", goals], ["WES", wes], ["Asana", asana], ["Attendance", attendance]];
  const failures = sources.filter(([, state]) => state.error);
  const plan = goals.data?.plan;
  const progress = goals.data?.weightedProgressPct;
  const score = wes.data?.status !== "unavailable" ? wes.data?.score : null;
  const taskSummary = asana.data?.summary;
  const attendanceSummary = attendance.data?.summary;
  const attendanceToday = attendance.data?.today;
  const goAsana = () => { dispatch(setSelectedEmployeeId(selectedEmployeeId || "me")); dispatch(setSelectedMonth(month)); };
  const goWes = () => { dispatch(setWesEmployeeId(selectedEmployeeId || "me")); dispatch(setWesMonth(month)); };
  const goAttendance = () => { dispatch(setAttendanceEmployeeId(selectedEmployeeId || "me")); dispatch(setAttendanceMonth(month)); };
  const goalTo = manage ? "/goals/approvals" : "/goals/my";
  const options = directory.filter((e) => String(e.id || e._id) !== String(user?.id || user?._id) && `${e.name} ${e.email} ${e.employeeId || ""}`.toLowerCase().includes(search.toLowerCase()));
  const actions = [];
  if (!loading && taskSummary?.overdue > 0) actions.push({ priority: "High", title: `${plural(taskSummary.overdue, "task")} overdue`, detail: "Review the deadlines and update progress in Asana.", to: "/asana-stats", action: "Review tasks", onClick: goAsana });
  if (!loading && !goals.error && !plan) actions.push({ priority: "Medium", title: "No approved goal plan this month", detail: wes.data?.reason || "WES needs an approved monthly plan before it can be calculated.", to: goalTo, action: manage ? "Review plans" : "Open my goals" });
  if (!manage && !loading && attendanceSummary?.incompleteDays > 0) actions.push({ priority: "Medium", title: `${plural(attendanceSummary.incompleteDays, "attendance record")} incomplete`, detail: "These days are missing a check-out.", to: "/attendance", action: "Open attendance", onClick: goAttendance });
  if (!manage && !loading && !attendance.error && attendanceSummary?.presentDays === 0) actions.push({ priority: "Low", title: "No attendance recorded this month", detail: "A missing record does not automatically mean absence.", to: "/attendance", action: "Review attendance", onClick: goAttendance });

  const checked = lastRefreshedAt
    ? `Checked ${new Date(lastRefreshedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : loading ? "Checking data" : "Not refreshed";

  // An employee's own score leads the panel. Managers already have the company figures above it.
  const wesRow = <PerformanceRow title="WES" lead={!manage} source={wes} percent={score} value={score == null ? null : `${score}%`} note={score == null ? wes.data?.reason || "Not available" : "Provisional, half goals and half Asana"} to="/wes" linkLabel="Calculation" onOpen={goWes} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dashboard"
        description={manage ? "Company operations and individual performance." : `Where you stand this month, ${user?.name?.split(" ")[0]}.`}
        actions={
          <>
            <span className="text-xs text-slate-500">{checked}</span>
            <Button disabled={loading} onClick={refreshDashboard}><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
          </>
        }
      />

      {failures.length > 0 && (
        <Notice tone="warning">
          Some of this data is unavailable.
          <ul className="mt-1 text-xs">{failures.map(([name, state]) => <li key={name}>{name}: {state.error}</li>)}</ul>
        </Notice>
      )}

      {manage && <CompanyToday attendance={attendance} />}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="ui-panel min-w-0">
          <div className="ui-toolbar justify-between !px-[18px]">
            <h2 className="ui-section-title">{manage ? "Individual overview" : "Your performance"}</h2>
            <div className={`flex min-w-0 basis-full flex-wrap items-center gap-2 sm:justify-end ${manage ? "sm:flex-nowrap xl:flex-1 xl:basis-0" : "sm:flex-1 sm:basis-0"}`}>
              {manage && (
                <>
                  <input type="search" aria-label="Find employee" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or ID" className="ui-field w-full min-w-0 sm:flex-1 xl:max-w-44" />
                  <select aria-label="Viewing" value={selectedEmployeeId || "me"} disabled={directoryLoading} onChange={(e) => selectEmployee(e.target.value, e.target.value === "me" ? user : directory.find((emp) => String(emp.id || emp._id) === e.target.value))} className="ui-field w-full min-w-0 sm:flex-1 xl:max-w-52">
                    <option value="me">My overview ({user?.name})</option>
                    {options.map((e) => <option key={e.id || e._id} value={e.id || e._id}>{e.name}{e.department ? ` · ${e.department}` : ""}</option>)}
                    {selectedEmployeeId !== "me" && !options.some((e) => String(e.id || e._id) === selectedEmployeeId) && <option value={selectedEmployeeId}>{profile?.name || "Selected employee"}</option>}
                  </select>
                </>
              )}
              <input type="month" aria-label="Month" value={month} onChange={(e) => changeMonth(e.target.value)} className="ui-field w-full shrink-0 sm:w-auto" />
            </div>
          </div>
          {directoryError && <p role="alert" className="border-b border-slate-200 px-[18px] py-2 text-xs text-amber-800">{directoryError}</p>}
          {manage && !self && <p className="border-b border-slate-200 px-[18px] py-2.5 text-sm text-slate-600">Viewing <strong className="font-semibold text-slate-900">{profile?.name || "selected employee"}</strong>{profile?.department ? `, ${profile.department}` : ""}</p>}
          <div className="divide-y divide-slate-100">
            {!manage && wesRow}
            <PerformanceRow title="Monthly goals" source={goals} percent={progress} value={progress == null ? null : `${progress}%`} note={plan ? "Weighted progress, approved plan" : "No approved monthly plan"} to={goalTo} linkLabel={manage ? "Review plans" : "My goals"} />
            <PerformanceRow title="Asana on-time" source={asana} percent={taskSummary?.total > 0 ? taskSummary.onTimePct : null} value={taskSummary?.total > 0 ? `${taskSummary.onTimePct}%` : null} note={taskSummary ? taskSummary.total ? `${taskSummary.onTime} of ${plural(taskSummary.total, "due task")} on time` : "No visible tasks due this month" : "No summary available"} to="/asana-stats" linkLabel="Tasks" onOpen={goAsana} />
            {manage && wesRow}
            {!manage && <PerformanceRow title="Attendance" source={attendance} value={attendanceSummary ? plural(attendanceSummary.presentDays, "day") : null} note={attendanceSummary ? `${attendanceSummary.lateDays} late, ${attendanceSummary.totalWorkingHours} hours. Today ${formatTime(attendanceToday?.checkInTime)} to ${formatTime(attendanceToday?.checkOutTime)}` : "No summary available"} to="/attendance" linkLabel="Records" onOpen={goAttendance} />}
          </div>
          <Disclosure title="Monthly breakdown" className="ui-panel-footer px-[18px]">
            <div className="grid gap-x-8 gap-y-4 pb-4 text-sm md:grid-cols-2">
              <section>
                <h3 className="font-medium">Approved goals</h3>
                {plan ? (
                  <ul className="mt-1.5 space-y-1.5 text-slate-600">
                    {plan.goals.map((g) => (
                      <li key={g.templateId} className="flex justify-between gap-3">
                        <span>{g.title}</span>
                        <span className="shrink-0 tabular-nums">{g.progressPct}% done, weight {g.weight}%</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-1.5 text-slate-500">{goals.error || "No approved monthly plan available."}</p>}
              </section>
              <section>
                <h3 className="font-medium">Asana tasks</h3>
                <p className="mt-1.5 text-slate-600">{taskSummary ? `${taskSummary.completed} completed, ${taskSummary.overdue} overdue, ${taskSummary.pending ?? 0} pending. ${taskSummary.withoutDeadline ?? 0} without a due date across all months.` : asana.error || "No task summary available."}</p>
                <h3 className="mt-3 font-medium">WES calculation</h3>
                <p className="mt-1.5 text-slate-600 tabular-nums">{score != null ? `Asana ${wes.data.asanaScore}% × 50% + goals ${wes.data.goalScore}% × 50% = ${score}%` : wes.error || wes.data?.reason || "Not available."}</p>
                {!manage && attendanceSummary && <p className="mt-3 text-slate-600">{attendanceSummary.incompleteDays} incomplete attendance {attendanceSummary.incompleteDays === 1 ? "day" : "days"} this month.</p>}
              </section>
            </div>
          </Disclosure>
        </section>

        <div className={`grid min-w-0 items-start gap-5 xl:grid-cols-1 ${manage ? "md:grid-cols-2" : ""}`}>
          <NextActions actions={actions.slice(0, 3)} loading={loading} incomplete={failures.length > 0} />
          {manage && <ReviewQueue />}
        </div>
      </div>

      <p className="max-w-[90ch] text-xs text-slate-500">A live monthly view, not a final performance review. Asana covers only tasks the company connection can see, and missing attendance records are not counted as absences.</p>
    </div>
  );
}
