import { peekRead } from "../../../shared/services/api";
import { useEffect, useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getAsanaStatsThunk,
  restoreAsanaSnapshot,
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
      const target = overrideParams.employeeId ?? selectedEmployeeId;
      const period = overrideParams.month ?? month;
      const url = !target || target === 'me' ? '/asana-stats/me' : '/asana-stats/employees/' + target;
      const snapshot = peekRead(url, { params: { month: period } });
      if (snapshot?.data?.data) dispatch(restoreAsanaSnapshot({ data: snapshot.data.data, employeeId: target || 'me', month: period }));
      return dispatch(
        getAsanaStatsThunk({
          employeeId: overrideParams.employeeId ?? selectedEmployeeId,
          month: overrideParams.month ?? month,
          force: overrideParams.force ?? true,
        })
      );
    },
    [dispatch, selectedEmployeeId, month]
  );

  useEffect(() => {
  if (!autoFetch) return;
  loadStats({ force: false });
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
    stats,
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
