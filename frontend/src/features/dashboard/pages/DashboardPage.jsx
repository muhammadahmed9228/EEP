import Disclosure from '../../../shared/components/Disclosure';
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Target, Gauge, CalendarCheck, CheckSquare, RefreshCw, ArrowRight } from "lucide-react";
import { fetchEmployees } from "../../employees/services/employeeService";
import { setSelectedEmployeeId, setSelectedMonth } from "../../asanaStats/asanaStatsSlice";
import { setWesMonth, setWesEmployeeId } from "../../wes/wesSlice";
import { setAttendanceMonth, setAttendanceEmployeeId } from "../../attendance/attendanceSlice";
import useDashboardData from "../hooks/useDashboardData";
import ManagementOverview from "../components/ManagementOverview";
import DashboardStatCard from "../components/DashboardStatCard";
import { formatTime } from "../../attendance/components/formatAttendance";

const SmallLink = ({ to, children, onClick }) => <Link to={to} onClick={onClick} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-700 hover:underline">{children}<ArrowRight className="h-3.5 w-3.5" /></Link>;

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
  if (!loading && !goals.error && !plan) actions.push({ title: "Monthly goal plan needs attention", detail: wes.data?.reason || "No approved plan is available for this month.", to: goalTo, action: manage ? "Review plans" : "Open my goals" });
  if (!loading && taskSummary?.overdue > 0) actions.push({ title: `${taskSummary.overdue} task(s) overdue`, detail: "Review deadlines and update task progress in Asana.", to: "/asana-stats", action: "Review tasks", onClick: goAsana });
  if (!manage && !loading && attendanceSummary?.incompleteDays > 0) actions.push({ title: `${attendanceSummary.incompleteDays} attendance record(s) incomplete`, detail: "Review missing check-out details.", to: "/attendance", action: "Open attendance", onClick: goAttendance });
  if (!manage && !loading && !attendance.error && attendanceSummary?.presentDays === 0) actions.push({ title: "No attendance recorded this month", detail: "Missing records do not automatically mean absence.", to: "/attendance", action: "Review attendance", onClick: goAttendance });

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-slate-900">Dashboard</h1><p className="mt-1 hidden text-sm sm:block text-slate-500">{manage?"Company operations and individual performance.":`Good to see you, ${user?.name?.split(" ")[0]}. Here is where you stand.`}</p></div>
      <div className="flex min-w-0 flex-wrap items-center gap-2"><span className="hidden text-xs sm:inline text-slate-500">{lastRefreshedAt ? `Last checked ${new Date(lastRefreshedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : loading ? "Checking data…" : "Not refreshed"}</span><button type="button" disabled={loading} onClick={refreshDashboard} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</button></div>
    </header>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <label className="text-xs text-slate-500">Month<input type="month" value={month} onChange={(e) => changeMonth(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900" /></label>
      {manage && <>
        <label className="text-xs text-slate-500">Find employee<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or ID" className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900" /></label>
        <label className="w-full min-w-0 flex-1 basis-full text-xs sm:basis-56 text-slate-500">Viewing<select value={selectedEmployeeId || "me"} disabled={directoryLoading} onChange={(e) => selectEmployee(e.target.value, e.target.value === "me" ? user : directory.find((emp) => String(emp.id || emp._id) === e.target.value))} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"><option value="me">My overview ({user?.name})</option>{options.map((e) => <option key={e.id || e._id} value={e.id || e._id}>{e.name}{e.department ? ` · ${e.department}` : ""}</option>)}{selectedEmployeeId !== "me" && !options.some((e) => String(e.id || e._id) === selectedEmployeeId) && <option value={selectedEmployeeId}>{profile?.name || "Selected employee"}</option>}</select></label>
      </>}
      {!self && <p className="w-full text-xs text-slate-500">Viewing {profile?.name || "selected employee"} · {month}</p>}
      {directoryError && <p role="alert" className="w-full text-xs text-amber-800">{directoryError}</p>}
    </div>
    {failures.length > 0 && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Some data could not load. Available sections are shown; use Refresh to retry.<ul className="mt-2 list-disc pl-4 text-xs">{failures.map(([name, state]) => <li key={name}>{name}: {state.error}</li>)}</ul></div>}
    {manage&&<ManagementOverview attendance={attendance}/>}
    <section><p className="ui-eyebrow mb-3">{manage?`Individual overview / ${profile?.name||"Selected employee"}`:"Your performance this month"}</p><div className={`grid grid-cols-2 gap-3 ${manage ? "xl:grid-cols-3" : "xl:grid-cols-4"}`}>
      <DashboardStatCard title="Monthly goals" value={progress == null ? "—" : `${progress}%`} subtitle={plan ? "Weighted progress · approved plan" : "No approved monthly plan"} icon={Target} data={goals.data} loading={goals.loading} error={goals.error} />
      <DashboardStatCard title="WES" value={score == null ? "—" : `${score}%`} subtitle={score == null ? wes.data?.reason || "Not available" : "Provisional · 50% goals + 50% Asana"} icon={Gauge} data={wes.data} loading={wes.loading} error={wes.error} />
      {!manage&&<DashboardStatCard title="Attendance" value={attendanceSummary ? (manage ? `${attendanceSummary.recorded}/${attendanceSummary.totalEmployees} recorded` : `${attendanceSummary.presentDays} days`) : "--"} subtitle={attendanceSummary ? (manage ? `${attendanceSummary.noRecord} no record | ${attendanceSummary.checkedIn} checked in | ${attendanceSummary.late} late` : `${attendanceSummary.lateDays} late | ${attendanceSummary.totalWorkingHours} hours`) : "No summary available"} icon={CalendarCheck} data={attendance.data} loading={attendance.loading} error={attendance.error} />}
      <DashboardStatCard title="Asana on-time" value={taskSummary?.total > 0 ? `${taskSummary.onTimePct}%` : "—"} subtitle={taskSummary ? taskSummary.total ? `${taskSummary.onTime}/${taskSummary.total} due tasks on time` : "No visible tasks due this month" : "No summary available"} icon={CheckSquare} data={asana.data} loading={asana.loading} error={asana.error} />
    </div></section>
    <section className="rounded-xl border border-slate-200 bg-white">
      <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">What to do next</h2>
      <div className="divide-y divide-slate-100">{loading ? <p className="p-4 text-sm text-slate-500">Checking your priorities…</p> : actions.length ? actions.slice(0, 3).map((a) => <div key={a.title} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div><p className="text-sm font-medium text-slate-900">{a.title}</p><p className="mt-1 text-xs text-slate-500">{a.detail}</p></div><SmallLink to={a.to} onClick={a.onClick}>{a.action}</SmallLink></div>) : <p className="p-4 text-sm text-slate-500">{failures.length ? "Resolve the loading errors above to check all priorities." : "No immediate issues found in the available monthly data."}</p>}</div>
    </section>
    <nav aria-label="Dashboard shortcuts" className="flex flex-wrap gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <SmallLink to={goalTo}>{manage ? "Review goal plans" : "My goals"}</SmallLink><SmallLink to="/asana-stats" onClick={goAsana}>Asana tasks</SmallLink><SmallLink to="/attendance" onClick={goAttendance}>Attendance</SmallLink><SmallLink to="/wes" onClick={goWes}>WES details</SmallLink>{manage && <SmallLink to="/employees">Manage employees</SmallLink>}
    </nav>
    <Disclosure title="Monthly breakdown" className="rounded-xl border border-slate-200 bg-white px-3 sm:px-4">
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <section><h3 className="text-sm font-medium">Approved goals</h3>{plan ? <ul className="mt-2 space-y-2">{plan.goals.map((g) => <li key={g.templateId} className="flex justify-between gap-3 text-xs text-slate-600"><span>{g.title}</span><span className="shrink-0">{g.progressPct}% · weight {g.weight}%</span></li>)}</ul> : <p className="mt-2 text-xs text-slate-500">{goals.error || "No approved monthly plan available."}</p>}</section>
        <section><h3 className="text-sm font-medium">Asana tasks</h3><p className="mt-2 text-xs text-slate-500">{taskSummary ? `${taskSummary.completed} completed · ${taskSummary.overdue} overdue · ${taskSummary.pending} pending · ${taskSummary.withoutDeadline} undated across all months` : asana.error || "No task summary available."}</p></section>
        <section><h3 className="text-sm font-medium">Attendance records</h3><p className="mt-2 text-xs text-slate-500">{attendanceSummary ? (manage ? `${attendanceSummary.checkedIn} checked in | ${attendanceSummary.checkedOut} checked out | ${attendanceSummary.noRecord} no record today` : `${attendanceSummary.lateDays} late | ${attendanceSummary.incompleteDays} incomplete | ${attendanceSummary.totalWorkingHours} hours. Today: ${formatTime(attendanceToday?.checkInTime)} / ${formatTime(attendanceToday?.checkOutTime)}`) : attendance.error || "No attendance summary available."}</p></section>
        <section><h3 className="text-sm font-medium">WES calculation</h3><p className="mt-2 text-xs text-slate-500">{score != null ? `Asana ${wes.data.asanaScore}% × 50% + goals ${wes.data.goalScore}% × 50% = ${score}%` : wes.error || wes.data?.reason || "Not available."}</p></section>
      </div>
    </Disclosure>
    <p className="text-xs text-slate-500">Live monthly overview, not a finalized performance review. Asana includes only tasks visible to the company connection. Missing attendance records are not counted as absences. Detail pages may have their own month and employee filters.</p>
  </div>;
}
