import { useState, useEffect, useCallback } from "react";
import api from "../../../shared/services/api";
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
    return ownerId ? ownerId === targetId : true;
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

const INITIAL_SOURCE_STATE = {
  data: null,
  loading: false,
  error: null,
};

export const useDashboardData = ({ user }) => {
  const isAdminOrSuperadmin =
    user?.role === ROLES.SUPERADMIN || user?.role === ROLES.ADMIN;

  const [month, setMonth] = useState(getCurrentMonth);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(() =>
    isAdminOrSuperadmin ? "" : "me"
  );
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(null);

  const [goalsState, setGoalsState] = useState(INITIAL_SOURCE_STATE);
  const [wesState, setWesState] = useState(INITIAL_SOURCE_STATE);
  const [asanaState, setAsanaState] = useState(INITIAL_SOURCE_STATE);
  const [attendanceState, setAttendanceState] = useState(INITIAL_SOURCE_STATE);

  useEffect(() => {
    if (!user) return;
    if (isAdminOrSuperadmin) {
      setSelectedEmployeeId((prev) => (prev === "me" ? "" : prev));
    } else {
      setSelectedEmployeeId("me");
      setSelectedEmployee(user);
    }
  }, [user, isAdminOrSuperadmin]);

  const fetchAllSources = useCallback(
    async ({ targetMonth, targetEmployeeId, targetEmployeeObj } = {}) => {
      const activeMonth = targetMonth || month;
      const activeEmpId =
        targetEmployeeId !== undefined ? targetEmployeeId : selectedEmployeeId;

      if (!user) return;

      // HR/CEO must select an employee before viewing employee-specific metrics
      if (isAdminOrSuperadmin && !activeEmpId) {
        setGoalsState({ data: null, loading: false, error: null });
        setWesState({ data: null, loading: false, error: null });
        setAsanaState({ data: null, loading: false, error: null });
        setAttendanceState({ data: null, loading: false, error: null });
        return;
      }

      const useSelfEndpoints = !isAdminOrSuperadmin || activeEmpId === "me";
      const resolvedEmpId = useSelfEndpoints
        ? normalizeId(user.id || user._id)
        : activeEmpId;

      setGoalsState((prev) => ({ ...prev, loading: true, error: null }));
      setWesState((prev) => ({ ...prev, loading: true, error: null }));
      setAsanaState((prev) => ({ ...prev, loading: true, error: null }));
      setAttendanceState((prev) => ({ ...prev, loading: true, error: null }));

      const goalsPromise = useSelfEndpoints
        ? api.get("/goal-plans/me", {
            params: {
              type: "monthly",
              period: activeMonth,
              page: 1,
              limit: 10,
            },
          })
        : api.get("/goal-plans", {
            params: {
              type: "monthly",
              period: activeMonth,
              page: 1,
              limit: 10,
            },
          });

      const wesPromise = useSelfEndpoints
        ? api.get("/wes/me", { params: { month: activeMonth } })
        : api.get(`/wes/employees/${activeEmpId}`, {
            params: { month: activeMonth },
          });

      const asanaPromise = useSelfEndpoints
        ? api.get("/asana-stats/me", { params: { month: activeMonth } })
        : api.get(`/asana-stats/employees/${activeEmpId}`, {
            params: { month: activeMonth },
          });

      const attendancePromise = useSelfEndpoints
        ? api.get("/attendance/me", { params: { month: activeMonth } })
        : api.get(`/attendance/employees/${activeEmpId}`, {
            params: { month: activeMonth },
          });

      const [goalsRes, wesRes, asanaRes, attendanceRes] =
        await Promise.allSettled([
          goalsPromise,
          wesPromise,
          asanaPromise,
          attendancePromise,
        ]);

      // 1. Goals
      if (goalsRes.status === "fulfilled") {
        const rawPayload = goalsRes.value?.data?.data ?? goalsRes.value?.data;
        const rawPlans = Array.isArray(rawPayload)
          ? rawPayload
          : rawPayload?.plans ?? rawPayload?.goalPlans ?? rawPayload?.items ?? [];

        const approvedPlan = pickApprovedMonthlyPlan(
          rawPlans,
          useSelfEndpoints ? "" : resolvedEmpId,
          activeMonth
        );
        const computed = computeApprovedGoalProgress(approvedPlan);

        setGoalsState({
          data: computed,
          loading: false,
          error: null,
        });
      } else {
        setGoalsState({
          data: null,
          loading: false,
          error: extractErrorMessage(
            goalsRes.reason,
            "Failed to load monthly goal progress."
          ),
        });
      }

      // 2. WES
      if (wesRes.status === "fulfilled") {
        const wesPayload = wesRes.value?.data?.data ?? wesRes.value?.data ?? null;
        setWesState({
          data: wesPayload,
          loading: false,
          error: null,
        });
      } else {
        setWesState({
          data: null,
          loading: false,
          error: extractErrorMessage(
            wesRes.reason,
            "Failed to load Work Efficiency Score."
          ),
        });
      }

      // 3. Asana Stats
      if (asanaRes.status === "fulfilled") {
        const asanaPayload =
          asanaRes.value?.data?.data ?? asanaRes.value?.data ?? null;
        setAsanaState({
          data: asanaPayload,
          loading: false,
          error: null,
        });
      } else {
        setAsanaState({
          data: null,
          loading: false,
          error: extractErrorMessage(
            asanaRes.reason,
            "Failed to load Asana task statistics."
          ),
        });
      }

      // 4. Attendance
      if (attendanceRes.status === "fulfilled") {
        const attendancePayload =
          attendanceRes.value?.data?.data ??
          attendanceRes.value?.data ??
          null;
        setAttendanceState({
          data: attendancePayload,
          loading: false,
          error: null,
        });
      } else {
        setAttendanceState({
          data: null,
          loading: false,
          error: extractErrorMessage(
            attendanceRes.reason,
            "Failed to load attendance summary."
          ),
        });
      }

      if (targetEmployeeObj) {
        setSelectedEmployee(targetEmployeeObj);
      } else if (useSelfEndpoints) {
        setSelectedEmployee(user);
      }

      setLastRefreshedAt(new Date().toISOString());
    },
    [user, isAdminOrSuperadmin, month, selectedEmployeeId]
  );

  useEffect(() => {
    if (!user) return;
    if (isAdminOrSuperadmin && !selectedEmployeeId) return;
    fetchAllSources({
      targetMonth: month,
      targetEmployeeId: selectedEmployeeId,
    });
  }, [user, isAdminOrSuperadmin, selectedEmployeeId, month, fetchAllSources]);

  const changeMonth = useCallback((nextMonth) => {
    if (nextMonth) {
      setMonth(nextMonth);
    }
  }, []);

  const selectEmployee = useCallback((employeeId, employeeObj = null) => {
    setSelectedEmployeeId(employeeId || "");
    setSelectedEmployee(employeeObj);
  }, []);

  const refreshDashboard = useCallback(() => {
    return fetchAllSources({
      targetMonth: month,
      targetEmployeeId: selectedEmployeeId,
      targetEmployeeObj: selectedEmployee,
    });
  }, [fetchAllSources, month, selectedEmployeeId, selectedEmployee]);

  return {
    month,
    selectedEmployeeId,
    selectedEmployee,
    lastRefreshedAt,
    goals: goalsState,
    wes: wesState,
    asana: asanaState,
    attendance: attendanceState,
    changeMonth,
    selectEmployee,
    refreshDashboard,
  };
};

export default useDashboardData;