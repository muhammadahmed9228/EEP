import { ExternalLink } from "lucide-react";

const TASK_STATUS_STYLES = {
  on_time: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed_late: "bg-amber-50 text-amber-800 border-amber-200",
  overdue: "bg-red-50 text-red-700 border-red-200",
  pending: "bg-sky-50 text-sky-700 border-sky-200",
  unknown: "bg-slate-100 text-slate-700 border-slate-200",
};

const formatDateValue = (val) => {
  if (!val) return "—";
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return String(val);
  return parsed.toLocaleDateString("en-CA");
};

const formatStatusLabel = (status) => {
  if (!status) return "Unknown";
  return String(status)
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const AsanaTaskTable = ({ tasks = [] }) => {
  if (!tasks.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-1">
        <p className="text-sm font-semibold text-slate-900">
          No Asana tasks match the selected filter
        </p>
        <p className="text-xs text-slate-500">
          Try switching the task status filter or selecting another month.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3.5">Task Name</th>
              <th className="px-4 py-3.5">Due Date</th>
              <th className="px-4 py-3.5">Completed Date</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Asana Link</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {tasks.map((task, idx) => {
              const statusKey = (task.status || "unknown").toLowerCase();
              const badgeClass =
                TASK_STATUS_STYLES[statusKey] || TASK_STATUS_STYLES.unknown;
              const dueDate = task.dueDate || task.dueOn || task.dueAt;

              return (
                <tr
                  key={task.gid || idx}
                  className="hover:bg-slate-50 transition-colors"
                >
                  <td className="px-4 py-3.5 font-medium text-slate-900">
                    <div className="max-w-md truncate" title={task.name}>
                      {task.name || "Untitled Task"}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {formatDateValue(dueDate)}
                  </td>

                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {task.completedAt ? formatDateValue(task.completedAt) : "—"}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${badgeClass}`}
                    >
                      {formatStatusLabel(task.status)}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap text-right">
                    {task.url ? (
                      <a
                        href={task.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
                      >
                        Open in Asana
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AsanaTaskTable;