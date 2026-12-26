import { loadTaskDirectory } from '../services/taskDirectory';
import DataFreshness from "../../../shared/components/DataFreshness";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { RefreshCw } from "lucide-react";

import { ROLES } from "../../../shared/constants/roles";
import { fetchEmployees } from "../../employees/services/employeeService";

import useAsanaStats from "../hooks/useAsanaStats";

import AsanaSummaryCards from "../components/AsanaSummaryCards";
import AsanaTaskFilters from "../components/AsanaTaskFilters";
import AsanaTaskTable from "../components/AsanaTaskTable";
import AsanaUnlinkedNotice from "../components/AsanaUnlinkedNotice";
import AsanaUserExplorer from "../components/AsanaUserExplorer";

import { Button, EmptyState, ErrorState, Field, Metric, Notice, PageControls, PageHeader, TableSkeleton, Tabs } from "../../../shared/components/DesignSystem";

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
    summary,
    stats,
    tasks,
    noDeadlineTasks,
    report,
    filteredTasks,
    taskStatusFilter,
    loading,
    error,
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
  const [directoryError, setDirectoryError] = useState("");

  // Load employee directory for HR/CEO
  useEffect(() => {
    if (!canSelectEmployee) return;

    let active = true;

    const loadDirectory = async () => {
      setEmployeesLoading(true);
      setDirectoryError("");

      try {
        await loadTaskDirectory(page => fetchEmployees({page,limit:100,status:'active'}), {
          isActive: () => active,
          onProgress: directory => { if (active) setEmployeesList(directory); },
        });
      } catch {
        if (active) {
          setEmployeesList([]);
          setDirectoryError("Could not load the employee list. Refresh the page to retry; your own statistics are still available.");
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

  const context = [employee?.department, employee?.employeeId, employee?.email].filter(Boolean).join(" · ");
  const noTasks = (
    <EmptyState title={`No tasks due in ${month}`}>
      Only tasks visible to the company Asana connection are counted. Try another month, or ask HR to check the connection's project access.
    </EmptyState>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Task Performance"
        description="How Asana tasks due this month were delivered. The on-time rate is half of WES."
        actions={activeTab === "employees" && (
          <Button onClick={handleRefresh} disabled={loading}><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
        )}
      >
        {canSelectEmployee && <Tabs label="Asana statistics views" value={activeTab} onChange={setActiveTab} items={[["employees", "Employee statistics"], ["explorer", "Asana workspace users"]]} />}
      </PageHeader>

      {activeTab === "explorer" && canSelectEmployee ? (
        <AsanaUserExplorer month={month} onMonthChange={changeMonth} />
      ) : (
        <>
          {directoryError && <Notice tone="warning">{directoryError}</Notice>}

          <PageControls status={summary && !isAsanaUnlinked && <DataFreshness data={stats} loading={loading} error={error} />}>
              <Field label="Month">
                <input id="asana-stats-month" type="month" value={month} onChange={(e) => changeMonth(e.target.value)} className="ui-field" />
              </Field>
              {canSelectEmployee && (
                <Field label="Employee" className="w-full sm:w-72">
                  <select id="asana-stats-employee" value={selectedEmployeeId} onChange={(e) => changeEmployee(e.target.value)} disabled={employeesLoading && !employeesList.length} aria-busy={employeesLoading} className="ui-field w-full">
                    <option value="me">My statistics ({user?.name || "Me"})</option>
                    {employeesList.map((emp) => {
                      const empId = emp.id || emp._id;
                      if (String(empId) === String(user?.id || user?._id)) return null;
                      return <option key={empId} value={empId}>{emp.name}{emp.department ? ` · ${emp.department}` : ""}</option>;
                    })}
                    {selectedEmployeeId !== "me" && !employeesList.some((emp) => String(emp.id || emp._id) === String(selectedEmployeeId)) && <option value={selectedEmployeeId}>Selected employee</option>}
                  </select>
                </Field>
              )}
          </PageControls>

          {loading && !summary ? (
            <div className="space-y-5">
              <div className="metric-strip">{["Due this month", "Completed", "On time", "Delayed", "Pending"].map((label) => <Metric key={label} label={label} loading />)}</div>
              <div className="ui-panel"><TableSkeleton label="Loading Task Performance" /></div>
            </div>
          ) : isAsanaUnlinked ? (
            <AsanaUnlinkedNotice message={error} employeeName={targetEmployeeName} canManage={canSelectEmployee} />
          ) : error && !summary ? (
            <div className="ui-panel"><ErrorState title="Task statistics could not load" message={error} onRetry={handleRefresh} /></div>
          ) : !summary ? (
            <div className="ui-panel"><EmptyState title={`No Asana statistics for ${month}`} action={<Button onClick={handleRefresh}>Refresh</Button>}>Choose another month, or refresh to check again.</EmptyState></div>
          ) : (
            <>
              {employee && !loading && (
                <p className="text-sm text-slate-600"><span className="mr-1.5 text-lg font-semibold tracking-tight text-slate-900">{employee.name}</span>{" "}{context && <span className="inline-block max-w-full break-words">{context}</span>}</p>
              )}
              <AsanaSummaryCards summary={summary} />

              <AsanaTaskTable
                key={`${selectedEmployeeId}-${month}-${taskStatusFilter}`}
                tasks={filteredTasks}
                toolbar={<AsanaTaskFilters tasks={tasks} statusFilter={taskStatusFilter} onStatusChange={changeTaskStatusFilter} />}
                empty={tasks.length ? <EmptyState title="No tasks with this status" action={<Button onClick={() => changeTaskStatusFilter("all")}>Show all tasks</Button>} /> : noTasks}
              />

              {noDeadlineTasks.length > 0 && (
                <details>
                  <summary>{noDeadlineTasks.length} {noDeadlineTasks.length === 1 ? "task has" : "tasks have"} no deadline and {noDeadlineTasks.length === 1 ? "is" : "are"} not counted</summary>
                  <p className="my-2 text-sm text-slate-500">These come from all months. Add a due date in Asana, then refresh, to count them in the right month.</p>
                  <AsanaTaskTable tasks={noDeadlineTasks} />
                </details>
              )}

              <details className="text-sm text-slate-500">
                <summary>How this is calculated</summary>
                <p className="mt-2 max-w-[80ch]">Percentages use every task due in the month. Delayed combines overdue tasks and tasks finished late. Statuses reflect the latest fetch in {report?.timezone || "the configured timezone"}, not a month-end snapshot. Only tasks visible to the company Asana connection are included, so zero does not prove someone has no tasks. WES also needs an approved monthly goal plan.</p>
              </details>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default AsanaStatsPage;
