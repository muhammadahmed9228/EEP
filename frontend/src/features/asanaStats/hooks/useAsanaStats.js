import { useEffect, useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getAsanaStatsThunk,
  setSelectedMonth,
  setSelectedEmployeeId,
  setTaskStatusFilter,
} from "../asanaStatsSlice";

export const useAsanaStats = ({ autoFetch = true } = {}) => {
  const dispatch = useDispatch();
  const {
    month,
    selectedEmployeeId,
    stats,
    taskStatusFilter,
    loading,
    error,
    errorStatus,
    isAsanaUnlinked,
  } = useSelector((state) => state.asanaStats);

  const loadStats = useCallback(
    (overrideParams = {}) => {
      return dispatch(
        getAsanaStatsThunk({
          employeeId: overrideParams.employeeId ?? selectedEmployeeId,
          month: overrideParams.month ?? month,
        })
      );
    },
    [dispatch, selectedEmployeeId, month]
  );

  useEffect(() => {
  if (!autoFetch) return;
  loadStats();
}, [autoFetch, loadStats]);

  const changeMonth = useCallback(
    (nextMonth) => {
      if (nextMonth) {
        dispatch(setSelectedMonth(nextMonth));
      }
    },
    [dispatch]
  );

  const changeEmployee = useCallback(
    (nextEmployeeId) => {
      dispatch(setSelectedEmployeeId(nextEmployeeId));
    },
    [dispatch]
  );

  const changeTaskStatusFilter = useCallback(
    (status) => {
      dispatch(setTaskStatusFilter(status));
    },
    [dispatch]
  );

  const tasks = useMemo(() => stats?.tasks ?? [], [stats]);

  const filteredTasks = useMemo(() => {
    if (!taskStatusFilter || taskStatusFilter === "all") {
      return tasks;
    }
    return tasks.filter((t) => (t.status || "").toLowerCase() === taskStatusFilter);
  }, [tasks, taskStatusFilter]);

  return {
    month,
    selectedEmployeeId,
    employee: stats?.employee ?? null,
    source: stats?.source ?? null,
    calculatedAt: stats?.calculatedAt ?? null,
    summary: stats?.summary ?? null,
    tasks,
    noDeadlineTasks: stats?.noDeadlineTasks || [],
    report: stats?.report || null,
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
  };
};

export default useAsanaStats;
