// Order matters: it is the left-to-right order of the composition bar and the filters.
export const TASK_STATUSES = [
  { value: "on_time", label: "On time", tone: "success", color: "var(--color-emerald-500)" },
  { value: "completed_late", label: "Completed late", tone: "warning", color: "var(--color-amber-400)" },
  { value: "overdue", label: "Overdue", tone: "danger", color: "var(--color-red-500)" },
  { value: "pending", label: "Pending", tone: "neutral", color: "#a3a6ae" },
  { value: "unknown", label: "Unknown", tone: "neutral", color: "#d3d4d8" },
];

const byValue = new Map(TASK_STATUSES.map((status) => [status.value, status]));

export const taskStatus = (value) => byValue.get(String(value || "unknown").toLowerCase()) || byValue.get("unknown");

export function countStatuses(tasks) {
  const counts = Object.fromEntries(TASK_STATUSES.map(({ value }) => [value, 0]));
  tasks.forEach((task) => { counts[taskStatus(task.status).value] += 1; });
  return counts;
}
