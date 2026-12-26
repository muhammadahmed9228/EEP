import DataFreshness from "../../../shared/components/DataFreshness";
import { fetchMyAsanaStats, fetchEmployeeAsanaStats } from "../../asanaStats/services/asanaStatsService";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RefreshCw } from "lucide-react";
import { ROLES } from "../../../shared/constants/roles";
import { fetchEmployees } from "../../employees/services/employeeService";
import useWes from "../hooks/useWes";
import WesScore from "../components/WesScore";
import WesAsanaSummary from "../components/WesAsanaSummary";
import WesGoalsBreakdown from "../components/WesGoalsBreakdown";
import { Button, EmptyState, ErrorState, Field, PageControls, PageHeader, Skeleton, TableSkeleton } from "../../../shared/components/DesignSystem";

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
  const asanaSummary = wesData?.asanaSummary || independentAsana?.summary;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Work Efficiency Score (WES)"
        description="Half on-time Asana tasks, half approved monthly goals. Calculated from live data, so every score is provisional."
        actions={<Button onClick={handleRefresh} disabled={loading}><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh</Button>}
      >
        <PageControls status={wesData && <DataFreshness data={wesData} loading={loading} error={error} />}>
          <Field label="Month">
            <input id="wes-reporting-month" type="month" value={month} onChange={(e) => changeMonth(e.target.value)} className="ui-field" />
          </Field>
          {canSelectEmployee && (
            <Field label="Employee" className="w-full sm:w-72">
              <select id="wes-employee-select" value={selectedEmployeeId} onChange={(e) => changeEmployee(e.target.value)} disabled={employeesLoading} className="ui-field w-full">
                <option value="me">My WES ({user?.name || "Me"})</option>
                {employeesList.map((emp) => {
                  const empId = emp.id || emp._id;
                  return <option key={empId} value={empId}>{emp.name}{emp.department ? ` · ${emp.department}` : ""}</option>;
                })}
              </select>
            </Field>
          )}
        </PageControls>
      </PageHeader>

      {loading && !wesData ? (
        <div className="ui-panel" role="status" aria-label="Loading WES">
          <div className="space-y-4 p-5"><Skeleton className="h-10 w-32" /><Skeleton className="h-2.5 w-full" /></div>
          <TableSkeleton label="Loading score details" rows={3} />
        </div>
      ) : error && !wesData ? (
        <div className="ui-panel"><ErrorState title="WES could not load" message={error} onRetry={handleRefresh} /></div>
      ) : !wesData ? (
        <div className="ui-panel"><EmptyState title={`No WES record for ${month}`} action={<Button onClick={handleRefresh}>Refresh</Button>}>Choose another month, or refresh to check again.</EmptyState></div>
      ) : (
        <>
          {employeeInfo && <p className="text-sm text-slate-600"><span className="mr-1.5 text-lg font-semibold tracking-tight text-slate-900">{employeeInfo.name}</span>{" "}{employeeInfo.email && <span className="inline-block max-w-full break-words">{employeeInfo.email}</span>}</p>}
          <WesScore wesData={wesData} isUnavailable={isUnavailable} manage={canSelectEmployee} />
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <WesGoalsBreakdown goalSummary={wesData.goalSummary} goalScore={wesData.goalScore} />
            <WesAsanaSummary asanaSummary={asanaSummary} independent={!wesData.asanaSummary && Boolean(independentAsana)} error={independentError} />
          </div>
        </>
      )}
    </div>
  );
};

export default WesPage;
