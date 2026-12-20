import DataFreshness from "../../../shared/components/DataFreshness";
import { Link } from "react-router-dom";
import { fetchMyAsanaStats, fetchEmployeeAsanaStats } from "../../asanaStats/services/asanaStatsService";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Calendar, RefreshCw, AlertCircle } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import { fetchEmployees } from "../../employees/services/employeeService";
import useWes from "../hooks/useWes";
import WesScoreCard from "../components/WesScoreCard";
import WesBreakdownCards from "../components/WesBreakdownCards";
import WesContributionBar from "../components/WesContributionBar";
import WesAsanaSummary from "../components/WesAsanaSummary";
import WesGoalsBreakdown from "../components/WesGoalsBreakdown";
import { Skeleton } from "../../../shared/components/DesignSystem";

const WesPage = () => {
  const { user } = useSelector((state) => state.auth);
  const canSelectEmployee =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;

  const {
    month,
    selectedEmployeeId,
    wesData,
    isUnavailable,
    loading,
    error,
    loadWes,
    changeMonth,
    changeEmployee,
  } = useWes();

  const [employeesList, setEmployeesList] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);

  useEffect(() => {
    if (!canSelectEmployee) return;

    let active = true;
    const loadDirectory = async () => {
      setEmployeesLoading(true);
      try {
        const res = await fetchEmployees({ page: 1, limit: 100 });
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

  useEffect(() => {
    if (!canSelectEmployee && selectedEmployeeId !== "me") {
      changeEmployee("me");
    }
  }, [canSelectEmployee, selectedEmployeeId, changeEmployee]);

  const handleRefresh = () => {
    loadWes({ employeeId: selectedEmployeeId, month });
  };

  const [independentAsana,setIndependentAsana]=useState(null);
  const [independentError,setIndependentError]=useState('');
  useEffect(()=>{
    let active=true;setIndependentAsana(null);setIndependentError('');
    if(!wesData || wesData.asanaSummary || loading)return;
    const id=canSelectEmployee?selectedEmployeeId:'me';
    (id==='me'?fetchMyAsanaStats(month):fetchEmployeeAsanaStats(id,month)).then(r=>{if(active)setIndependentAsana(r.data);}).catch(e=>{if(active)setIndependentError(e.message||'Task performance unavailable');});
    return()=>{active=false;};
  },[wesData,loading,month,selectedEmployeeId,canSelectEmployee]);
  const employeeInfo = wesData?.employee || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Work Efficiency Score (WES)
          </h1>
          <p className="mt-1 hidden text-sm text-slate-600 sm:block">
            {canSelectEmployee
              ? "Review provisional monthly efficiency scores across employees based on Asana timeliness and approved monthly goals."
              : "View your provisional monthly efficiency score and performance breakdown."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Refreshing..." : "Refresh"}</span>
        </button>
      </div>

      {/* Month & HR/CEO Employee Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-end gap-4">
        <div>
          <label
            htmlFor="wes-reporting-month"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Reporting Month
          </label>
          <div className="relative">
            <Calendar className="h-4 w-4 text-slate-400 left-3 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
            <input
              id="wes-reporting-month"
              type="month"
              value={month}
              onChange={(e) => changeMonth(e.target.value)}
              className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        {canSelectEmployee && (
          <div className="min-w-0 sm:min-w-[240px] flex-1 max-w-sm">
            <label
              htmlFor="wes-employee-select"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Employee
            </label>
            <select
              id="wes-employee-select"
              value={selectedEmployeeId}
              onChange={(e) => changeEmployee(e.target.value)}
              disabled={employeesLoading}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="me">My WES ({user?.name || "Me"})</option>
              {employeesList.map((emp) => {
                const empId = emp.id || emp._id;
                return (
                  <option key={empId} value={empId}>
                    {emp.name}
                    {emp.employeeId ? ` (${emp.employeeId})` : ""}
                    {emp.department ? ` — ${emp.department}` : ""}
                  </option>
                );
              })}
            </select>
          </div>
        )}
      </div>

      {/* Employee Context Banner */}
      {employeeInfo && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-slate-900">
              {employeeInfo.name}
            </span>
            {employeeInfo.email ? ` · ${employeeInfo.email}` : ""}
          </div>
          <span className="text-slate-500">
            Read-only view · No manual score overrides
          </span>
        </div>
      )}

      {/* Main States */}
      {loading && !wesData ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10">
          <div className="space-y-3" role="status" aria-label="Loading WES"><Skeleton className="h-8 w-40"/><Skeleton className="h-40 w-full"/></div>
        </div>
      ) : error && !wesData ? (
        <div
          role="alert"
          className="bg-white border border-red-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-800">
                Unable to load WES data
              </p>
              <p className="text-sm text-red-700 mt-0.5">{error}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : !wesData ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            No WES record found for {month}
          </p>
          <p className="text-xs text-slate-500">
            Select another reporting month or refresh to check again.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <DataFreshness data={wesData} loading={loading} error={error} />
          <WesScoreCard wesData={wesData} isUnavailable={isUnavailable} />
          {isUnavailable&&<div className="flex flex-wrap items-center gap-4 text-sm"><Link className="ui-button ui-button-primary" to={canSelectEmployee?"/goals/approvals":"/goals/my"}>Review monthly goals</Link><Link className="text-slate-600 underline" to="/asana-stats">View Task Performance</Link></div>}

          <WesBreakdownCards wesData={wesData} />

          <WesContributionBar wesData={wesData} isUnavailable={isUnavailable} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <WesAsanaSummary asanaSummary={wesData.asanaSummary||independentAsana?.summary} />
              {!wesData.asanaSummary&&independentAsana&&<p className="mt-2 text-xs text-slate-500">Independent Asana report for {month}; this is not a calculated WES contribution.</p>}
              {independentError&&<p role="alert" className="mt-2 text-xs text-red-700">{independentError}</p>}
            </div>
            <div className="lg:col-span-7">
              <WesGoalsBreakdown
                goalSummary={wesData.goalSummary}
                goalScore={wesData.goalScore}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WesPage;