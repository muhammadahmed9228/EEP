import { useState, useEffect, useCallback, useRef } from "react";
import api, { peekRead } from "../../../shared/services/api";
import { ROLES } from "../../../shared/constants/roles";

const getCurrentMonth = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const extractErrorMessage = (err, fallbackMessage) => {
  return (
    err?.response?.data?.message ||
    err?.message ||
    fallbackMessage
  );
};

const normalizeId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value.id || value._id || "");
};

const pickApprovedMonthlyPlan = (rawPlans, targetEmployeeId, period) => {
  const plans = Array.isArray(rawPlans) ? rawPlans : [];
  const targetId = normalizeId(targetEmployeeId);

  const matchingPlans = plans.filter((plan) => {
    const planType = String(plan?.type || "monthly").toLowerCase();
    const planPeriod = plan?.period || plan?.month || "";
    const status = String(plan?.status || "").toLowerCase();

    const typeMatch = planType === "monthly";
    const periodMatch = !period || planPeriod === period;
    const approvedMatch = status === "approved";

    if (!typeMatch || !periodMatch || !approvedMatch) return false;

    if (!targetId) return true;

    const ownerId = normalizeId(
      plan?.employeeId || plan?.employee || plan?.userId || plan?.user
    );
    return ownerId === targetId;
  });

  if (!matchingPlans.length) return null;

  return [...matchingPlans].sort(
    (a, b) => (Number(b?.revision) || 0) - (Number(a?.revision) || 0)
  )[0];
};

const computeApprovedGoalProgress = (plan) => {
  if (!plan) {
    return { plan: null, weightedProgressPct: null };
  }

  const goals = Array.isArray(plan.goals) ? plan.goals : [];
  const approvedGoals = goals.filter((goal) => {
    if (!goal || typeof goal !== "object") return false;
    if (!goal.status) return true;
    return String(goal.status).toLowerCase() === "approved";
  });

  if (!approvedGoals.length) {
    return { plan, weightedProgressPct: null };
  }

  const total = approvedGoals.reduce((acc, goal) => {
    const weight = Number(goal.weight) || 0;
    const progress = Number(goal.progressPct ?? goal.progress ?? 0);
    const clampedProgress = Math.min(100, Math.max(0, progress));
    return acc + (clampedProgress * weight) / 100;
  }, 0);

  return {
    plan: { ...plan, goals: approvedGoals },
    weightedProgressPct: Number(total.toFixed(1)),
  };
};

const INITIAL_SOURCE_STATE = { data: null, loading: false, error: null, key: null };

export const useDashboardData = ({ user }) => {
  const isAdminOrSuperadmin = [ROLES.ADMIN, ROLES.SUPERADMIN].includes(user?.role);
  const requestVersion = useRef(0);
  const [month, setMonth] = useState(getCurrentMonth);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('me');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(null);
  const [goalsState, setGoalsState] = useState(INITIAL_SOURCE_STATE);
  const [wesState, setWesState] = useState(INITIAL_SOURCE_STATE);
  const [asanaState, setAsanaState] = useState(INITIAL_SOURCE_STATE);
  const [attendanceState, setAttendanceState] = useState(INITIAL_SOURCE_STATE);

  const fetchAllSources = useCallback(async ({ force = false } = {}) => {
    if (!user) return;
    const version = ++requestVersion.current;
    const self = !isAdminOrSuperadmin || selectedEmployeeId === 'me';
    const id = self ? normalizeId(user.id || user._id) : selectedEmployeeId;
    const metricParams = { month };
    const goalParams = { ...(self ? {} : { employee: id }), type: 'monthly', period: month, page: 1, limit: 10 };
    const sources = [
      ['goals', self ? '/goal-plans/me' : '/goal-plans', goalParams, setGoalsState, payload => {
        const plans = Array.isArray(payload) ? payload : payload?.plans || payload?.goalPlans || payload?.items || [];
        return { ...computeApprovedGoalProgress(pickApprovedMonthlyPlan(plans, id, month)), clientCache: payload?.clientCache };
      }],
      ['wes', self ? '/wes/me' : '/wes/employees/' + id, metricParams, setWesState],
      ['asana', self ? '/asana-stats/me' : '/asana-stats/employees/' + id, metricParams, setAsanaState],
      ['attendance', isAdminOrSuperadmin ? '/attendance/overview' : '/attendance/me', isAdminOrSuperadmin ? {} : metricParams, setAttendanceState],
    ];
    if (self) setSelectedEmployee(user);
    const operations = sources.map(async ([name, url, params, setState, transform = value => value]) => {
      const key = JSON.stringify([id, url, params]);
      const previous = peekRead(url, { params });
      setState(current => ({ data: previous ? transform(previous.data.data) : current.key === key && Date.now() < (current.hardUntil || 0) ? current.data : null, key, loading: true, error: null, hardUntil: previous?.clientCache ? previous.clientCache.hardUntil : current.hardUntil }));
      const started = performance.now();
      try {
        const response = await api.get(url, { params, forceRefresh: force, ...(name === 'attendance' ? { timeout: 150000 } : {}) });
        if (version !== requestVersion.current) return;
        const receivedAt = response.clientCache?.receivedAt || Date.now();
        setState({ data: transform(response.data.data), loading: false, error: null, key, hardUntil: response.clientCache?.hardUntil || receivedAt + (name === 'attendance' ? 60000 : name === 'goals' ? 60000 : 330000) });
        setLastRefreshedAt(new Date(receivedAt).toISOString());
      } catch (error) {
        if (version !== requestVersion.current) return;
        setState(current => ({ ...current, data: [401,403,404,409,422].includes(error.status) || Date.now() >= (current.hardUntil || 0) ? null : current.data, loading: false, error: extractErrorMessage(error, 'This data source is unavailable.') }));
      } finally {
        performance.clearMeasures('eep.dashboard.' + name);
        performance.measure('eep.dashboard.' + name, { start: started, end: performance.now() });
      }
    });
    await Promise.allSettled(operations); // Completion tracking only; each source renders independently.
  }, [user, isAdminOrSuperadmin, selectedEmployeeId, month]);

  useEffect(() => {
    fetchAllSources();
    return () => { requestVersion.current++; };
  }, [fetchAllSources]);
  const changeMonth = useCallback(value => { if (value) setMonth(value); }, []);
  const selectEmployee = useCallback((id, employee = null) => { setSelectedEmployeeId(id || 'me'); setSelectedEmployee(employee); }, []);
  const refreshDashboard = useCallback(() => fetchAllSources({ force: true }), [fetchAllSources]);
  return { month, selectedEmployeeId, selectedEmployee, lastRefreshedAt, goals: goalsState, wes: wesState, asana: asanaState, attendance: attendanceState, changeMonth, selectEmployee, refreshDashboard };
};
export default useDashboardData;
