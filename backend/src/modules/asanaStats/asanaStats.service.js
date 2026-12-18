
const User = require("../users/user.model");
const ApiError = require("../../utils/ApiError");
const { timed } = require('../../utils/performance');

const {
  getAssignedTasks,
} = require("../../integrations/asana/asana.tasks.client");

const {
  validateMonth,
  validateEmployeeId,
} = require("./asanaStats.validation");

const TIMEZONE =
  process.env.ASANA_REPORT_TIMEZONE || "Asia/Karachi";
const dateFormatter = new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });


const dateFromParts = (date) => {
  const parts = dateFormatter.formatToParts(new Date(date));

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
};

const getDueDate = (task) =>
  task.due_at
    ? dateFromParts(task.due_at)
    : task.due_on || null;

const getTaskStatus = (task, today, now) => {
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

  return (task.due_at ? new Date(task.due_at).getTime() < now.getTime() : dueDate < today) ? "overdue" : "pending";
};

const pct = (value, total) =>
  total === 0
    ? 0
    : Math.round((value / total) * 10000) / 100;

const calculateStats = (tasks, month, { now = new Date() } = {}) => {
  const today = dateFromParts(now);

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
  const noDeadlineTasks = [];

  for (const task of tasks) {
    const dueDate = getDueDate(task);

    if (!dueDate) {
      summary.withoutDeadline++;
      noDeadlineTasks.push({ gid: task.gid, name: task.name, completed: Boolean(task.completed), completedAt: task.completed_at || null, status: "no_deadline", url: task.permalink_url || null });
      continue;
    }

    if (!dueDate.startsWith(month)) continue;

    const status = getTaskStatus(task, today, now);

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
      completedDate: task.completed_at ? dateFromParts(task.completed_at) : null,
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
    noDeadlineTasks,
    report: { timezone: TIMEZONE, visibility: "connection_access_only", withoutDeadlineScope: "all_visible_assigned_tasks", statusAsOf: now.toISOString() },
  };
};

const getEmployeeStats = async (employeeId, month) => {
  validateEmployeeId(employeeId);
  validateMonth(month);

  const employee = await timed('database', 'employee.report', () => User.findById(employeeId)
    .select(
      "name email employeeId department role status asanaUserGid asanaSyncStatus asanaWorkspaceGid"
    )
    .lean());

  if (!employee || employee.status !== "active") {
    throw new ApiError(404, "Active employee not found");
  }

  if (!employee.asanaUserGid || employee.asanaSyncStatus === "Unlinked") {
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

  if (employee.asanaWorkspaceGid && employee.asanaWorkspaceGid !== workspaceGid) {
    throw new ApiError(409, "Employee is not linked to the configured Asana workspace");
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
    cache: tasks.cache || null,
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
