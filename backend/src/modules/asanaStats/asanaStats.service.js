
const User = require("../users/user.model");
const ApiError = require("../../utils/ApiError");

const {
  getAssignedTasks,
} = require("../../integrations/asana/asana.tasks.client");

const {
  validateMonth,
  validateEmployeeId,
} = require("./asanaStats.validation");

const TIMEZONE =
  process.env.ASANA_REPORT_TIMEZONE || "Asia/Karachi";

const localDate = (date) => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
};

const dateFromParts = (date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(date));

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
};

const getDueDate = (task) =>
  task.due_at
    ? dateFromParts(task.due_at)
    : task.due_on || null;

const getTaskStatus = (task, today) => {
  const dueDate = getDueDate(task);

  if (!dueDate) return "no_deadline";

  if (task.completed) {
    if (!task.completed_at) return "unknown";

    const completedDate = dateFromParts(task.completed_at);

    // Due date without time: completion is allowed
    // through the end of the due date.
    const late = task.due_at
      ? new Date(task.completed_at).getTime() >
        new Date(task.due_at).getTime()
      : completedDate > dueDate;

    return late ? "completed_late" : "on_time";
  }

  return dueDate < today ? "overdue" : "pending";
};

const pct = (value, total) =>
  total === 0
    ? 0
    : Math.round((value / total) * 10000) / 100;

const calculateStats = (tasks, month) => {
  const today = dateFromParts(new Date());

  const summary = {
    total: 0,
    completed: 0,
    onTime: 0,
    delayed: 0,
    pending: 0,
    overdue: 0,
    completedLate: 0,
    unknown: 0,
    withoutDeadline: 0,
  };

  const selected = [];

  for (const task of tasks) {
    const dueDate = getDueDate(task);

    if (!dueDate) {
      summary.withoutDeadline++;
      continue;
    }

    if (!dueDate.startsWith(month)) continue;

    const status = getTaskStatus(task, today);

    summary.total++;

    if (task.completed) summary.completed++;

    if (status === "on_time") summary.onTime++;

    if (status === "completed_late") {
      summary.completedLate++;
      summary.delayed++;
    }

    if (status === "overdue") {
      summary.overdue++;
      summary.delayed++;
    }

    if (status === "pending") summary.pending++;
    if (status === "unknown") summary.unknown++;

    selected.push({
      gid: task.gid,
      name: task.name,
      completed: Boolean(task.completed),
      completedAt: task.completed_at || null,
      dueOn: task.due_on || null,
      dueAt: task.due_at || null,
      dueDate,
      status,
      url: task.permalink_url || null,
    });
  }

  selected.sort(
    (a, b) =>
      a.dueDate.localeCompare(b.dueDate) ||
      a.gid.localeCompare(b.gid)
  );

  return {
    summary: {
      ...summary,
      completionPct: pct(summary.completed, summary.total),
      onTimePct: pct(summary.onTime, summary.total),
      delayedPct: pct(summary.delayed, summary.total),
      pendingPct: pct(summary.pending, summary.total),
    },
    tasks: selected,
  };
};

const getEmployeeStats = async (employeeId, month) => {
  validateEmployeeId(employeeId);
  validateMonth(month);

  const employee = await User.findById(employeeId)
    .select(
      "name email employeeId department role status asanaUserGid"
    )
    .lean();

  if (!employee || employee.status !== "active") {
    throw new ApiError(404, "Active employee not found");
  }

  if (!employee.asanaUserGid) {
    throw new ApiError(
      409,
      "Employee is not linked to an Asana account"
    );
  }

  const workspaceGid = process.env.ASANA_WORKSPACE_GID;

  if (!workspaceGid || !/^\d+$/.test(workspaceGid)) {
    throw new ApiError(
      503,
      "ASANA_WORKSPACE_GID is not configured"
    );
  }

  const tasks = await getAssignedTasks(
    workspaceGid,
    employee.asanaUserGid
  );

  const result = calculateStats(tasks, month);

  return {
    employee: {
      id: employee._id,
      name: employee.name,
      email: employee.email,
      employeeId: employee.employeeId,
      department: employee.department,
    },
    month,
    workspaceGid,
    calculatedAt: new Date().toISOString(),
    source: "asana_live",
    ...result,
  };
};

const getMyStats = async (user, month) =>
  getEmployeeStats(user._id, month);

module.exports = {
  getEmployeeStats,
  getMyStats,
  calculateStats,
};
